#:sdk Microsoft.NET.Sdk.Web
#:package Npgsql@10.0.3
#:property PublishAot=false
#:property RestorePackagesWithLockFile=false
// API thử của S4: cùng .NET 10, cùng câu lệnh tạo đơn như S1. Database nằm trong container để khỏi tạo thêm tài nguyên.
using System.Diagnostics;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Text;
using Npgsql;

var app = WebApplication.CreateBuilder(args).Build();
await using var db = NpgsqlDataSource.Create("Host=127.0.0.1;Username=postgres;Database=postgres");
var boot = Guid.NewGuid();
app.UseWebSockets();

app.MapGet("/ready", async () => await db.CreateCommand("select 1").ExecuteScalarAsync());
app.MapGet("/info", () => new
{
    boot,
    location = Environment.GetEnvironmentVariable("CLOUDFLARE_LOCATION"),
    region = Environment.GetEnvironmentVariable("CLOUDFLARE_REGION"),
    country = Environment.GetEnvironmentVariable("CLOUDFLARE_COUNTRY_A2"),
});
app.MapPost("/orders", async (Order o) =>
{
    await using var sell = db.CreateCommand("select sell($1, $2, 29000, 'cash', u(71))");
    sell.Parameters.AddWithValue(o.Id);
    sell.Parameters.AddWithValue(o.CallNumber);
    return Results.Ok(new { answer = await sell.ExecuteScalarAsync() });
});
// Database thật sẽ ở Singapore. Đo một lượt đi về từ container tới đó để cộng thêm vào thời gian tạo đơn
app.MapGet("/singapore", async () =>
{
    var times = new List<double>();
    for (var i = 0; i < 20; i++)
    {
        using var socket = new TcpClient();
        var start = Stopwatch.GetTimestamp();
        await socket.ConnectAsync("dynamodb.ap-southeast-1.amazonaws.com", 443);
        times.Add(Stopwatch.GetElapsedTime(start).TotalMilliseconds);
    }
    times.Sort();
    return new { median = times[10], max = times[^1] };
});
app.Map("/ws", async (HttpContext http) =>
{
    using var socket = await http.WebSockets.AcceptWebSocketAsync();
    await socket.SendAsync(Encoding.UTF8.GetBytes(boot.ToString()), WebSocketMessageType.Text, true, http.RequestAborted);
    var buffer = new byte[256];
    while (true)
    {
        var got = await socket.ReceiveAsync(buffer, http.RequestAborted);
        if (got.MessageType == WebSocketMessageType.Close) break;
        await socket.SendAsync(buffer.AsMemory(0, got.Count), WebSocketMessageType.Text, true, http.RequestAborted);
    }
});
app.Run("http://0.0.0.0:8080");

record Order(Guid Id, string CallNumber);
