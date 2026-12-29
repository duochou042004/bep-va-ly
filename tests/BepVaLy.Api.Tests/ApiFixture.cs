using System.Diagnostics;
using BepVaLy.Api.Tests;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Npgsql;
using Xunit;

[assembly: AssemblyFixture(typeof(ApiFixture))]

namespace BepVaLy.Api.Tests;

// Một database riêng cho cả lượt test, xong thì xóa. Không đụng database dev
public class ApiFixture : WebApplicationFactory<Program>, IAsyncLifetime
{
    private static new readonly string Server = Environment.GetEnvironmentVariable("ConnectionStrings__Default")
        ?? throw new InvalidOperationException("Chạy bằng pnpm check, để có kết nối database");

    // Kết nối quản trị, không bị giới hạn quyền như API
    public string Database { get; } = NewDatabase();

    public static string NewDatabase() =>
        new NpgsqlConnectionStringBuilder(Server) { Database = $"bvl_test_{Guid.NewGuid():N}", Pooling = false }
            .ConnectionString;

    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.UseSetting("ConnectionStrings:Default", Database);

    public async ValueTask InitializeAsync()
    {
        Assert.Equal(0, await RunApiAsync("migrate", Database));
        Assert.Equal(0, await RunApiAsync("seed", Database));
        await ExecuteAsync(Database, TenantB.Sql);
        // Bật máy chủ trước khi các lớp test chạy song song. Không thì có thể sinh hai máy chủ, tin realtime gửi ở bên này không tới bên kia
        CreateClient().Dispose();
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await DropAsync(Database);
        GC.SuppressFinalize(this);
    }

    public static Task DropAsync(string database) => ExecuteAsync(
        Server, $"drop database if exists {new NpgsqlConnectionStringBuilder(database).Database} with (force)");

    public static async Task<object?> ExecuteAsync(string database, string sql)
    {
        await using var source = NpgsqlDataSource.Create(database);
        await using var command = source.CreateCommand(sql);
        return await command.ExecuteScalarAsync(TestContext.Current.CancellationToken);
    }

    // Chạy lệnh như ngoài đời: một tiến trình riêng, trả mã thoát
    public static async Task<int> RunApiAsync(string command, string database, string environment = "Development")
    {
        var start = new ProcessStartInfo("dotnet", [typeof(Program).Assembly.Location, command]);
        start.Environment["ConnectionStrings__Default"] = database;
        start.Environment["ASPNETCORE_ENVIRONMENT"] = environment;
        using var process = Process.Start(start)!;
        await process.WaitForExitAsync(TestContext.Current.CancellationToken);
        return process.ExitCode;
    }

    public HttpClient CreateDeviceClient(string token)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", $"bvl_device={token}");
        return client;
    }
}
