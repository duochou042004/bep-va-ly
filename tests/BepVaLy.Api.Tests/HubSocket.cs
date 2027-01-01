using System.Net.WebSockets;
using System.Text;
using Xunit;

namespace BepVaLy.Api.Tests;

// Giao thức JSON của SignalR: mỗi tin kết thúc bằng ký tự 0x1E, "type" 1 là sự kiện, 6 là ping
public sealed class HubSocket(WebSocket socket) : IDisposable
{
    private readonly Queue<string> _messages = [];
    private string _partial = "";

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public static async Task<HubSocket> ConnectAsync(ApiFixture api, string token)
    {
        var client = api.Server.CreateWebSocketClient();
        client.ConfigureRequest = request => request.Headers.Cookie = $"bvl_device={token}";
        var hub = new HubSocket(await client.ConnectAsync(new("ws://localhost/hubs/store"), Ct));
        await hub.SendAsync("""{"protocol":"json","version":1}""");
        Assert.Equal("{}", await hub.ReceiveAsync());
        return hub;
    }

    public Task SendAsync(string message) =>
        socket.SendAsync(Encoding.UTF8.GetBytes(message + '\u001e'), WebSocketMessageType.Text, true, Ct);

    public async Task<string> ReceiveAsync()
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(Ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(5));
        var buffer = new byte[4096];
        while (true)
        {
            while (_messages.TryDequeue(out var message))
                if (message != """{"type":6}""")
                    return message;
            var read = await socket.ReceiveAsync(buffer, timeout.Token);
            var parts = (_partial + Encoding.UTF8.GetString(buffer, 0, read.Count)).Split('\u001e');
            _partial = parts[^1];
            foreach (var part in parts[..^1])
                _messages.Enqueue(part);
        }
    }

    public async Task AssertChangedAsync() => Assert.Equal(
        """{"type":1,"target":"changed","arguments":[{"topic":"orders"}]}""", await ReceiveAsync());

    // Tin đi qua cùng kết nối theo thứ tự: hỏi một câu, câu trả lời tới trước thì không có tin nào ở giữa
    public async Task AssertQuietAsync()
    {
        await SendAsync("""{"type":1,"invocationId":"1","target":"khong-co","arguments":[]}""");
        Assert.StartsWith("""{"type":3,"invocationId":"1",""", await ReceiveAsync());
    }

    // Server ngắt: chỉ được thấy lời chào (type 7), không có tin nào khác
    public async Task AssertClosedAsync()
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(Ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(5));
        var buffer = new byte[4096];
        try
        {
            while (await socket.ReceiveAsync(buffer, timeout.Token) is { MessageType: not WebSocketMessageType.Close } read)
                Assert.DoesNotContain("changed", Encoding.UTF8.GetString(buffer, 0, read.Count), StringComparison.Ordinal);
        }
        catch (Exception error) when (error is IOException or WebSocketException)
        {
            // Đứt ngang cũng là đã ngắt
        }
    }

    public void Dispose() => socket.Dispose();
}
