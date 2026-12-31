using System.Net;
using System.Net.Http.Json;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.RegularExpressions;
using BepVaLy.Api.Orders;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Mvc.Testing.Handlers;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BepVaLy.Api.Tests;

// TK-2
public partial class SessionTests(ApiFixture api)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static async Task<PosCurrentStaff?> WhoAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<PosState>("/api/pos/state", Ct))!.CurrentStaff;

    private static async Task<JsonElement> ErrorAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
        Assert.Equal(code, problem.GetProperty("code").GetString());
        return problem;
    }

    // Trình duyệt thật: cookie tự giữ và tự gửi lại
    private HttpClient Browser(string token)
    {
        var handler = new CookieContainerHandler();
        handler.Container.Add(new Uri("http://localhost"), new Cookie("bvl_device", token));
        return api.CreateDefaultClient(handler);
    }

    [Fact]
    public async Task BothRolesLogInAndOutOnPos()
    {
        var team = await Team.CreateAsync(api);
        var client = Browser(team.Pos);
        Assert.Null(await WhoAsync(client));

        Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(client, team.Mai, Team.Pin)).StatusCode);
        Assert.Equal(new(team.Mai, "Mai", "staff"), await WhoAsync(client));
        Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(client, team.Owner, Team.Pin)).StatusCode);
        Assert.Equal(new(team.Owner, "Chủ", "owner"), await WhoAsync(client));

        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsync("/api/session/logout", null, Ct)).StatusCode);
        Assert.Null(await WhoAsync(client));
    }

    // TK-1: PIN đúng trên thiết bị lạ vẫn bị từ chối, và không tính là một lần sai
    [Theory]
    [InlineData(null)]
    [InlineData("la")]
    [InlineData("test-revoked")]
    public async Task CorrectPinOnUnknownDeviceIsRejected(string? token)
    {
        var team = await Team.CreateAsync(api);
        var client = token is null ? api.CreateClient() : api.CreateDeviceClient(token);

        foreach (var pin in new[] { Team.Pin, "000000" })
            await ErrorAsync(await Team.LoginAsync(client, team.Mai, pin), HttpStatusCode.Unauthorized, "DEVICE_NOT_REGISTERED");

        Assert.Equal((short)0, await ApiFixture.ExecuteAsync(api.Database, $"select failed_pin_attempts from staff where id = '{team.Mai}'"));
    }

    [Fact]
    public async Task FiveWrongPinsLockForFiveMinutes()
    {
        var team = await Team.CreateAsync(api);
        var client = api.CreateDeviceClient(team.Pos);

        for (var left = 4; left > 0; left--)
        {
            var problem = await ErrorAsync(await Team.LoginAsync(client, team.Mai, "000000"), HttpStatusCode.Unauthorized, "LOGIN_FAILED");
            Assert.Equal(left, problem.GetProperty("attemptsLeft").GetInt32());
        }
        var locked = await ErrorAsync(await Team.LoginAsync(client, team.Mai, "000000"), HttpStatusCode.TooManyRequests, "LOGIN_LOCKED");
        Assert.Equal(DateTimeOffset.UtcNow.AddMinutes(5), locked.GetProperty("lockedUntil").GetDateTimeOffset(), TimeSpan.FromSeconds(30));

        // Đang khóa thì PIN đúng cũng bị từ chối, và không kéo dài giờ khóa. Người khác vẫn vào được
        var again = await ErrorAsync(await Team.LoginAsync(client, team.Mai, Team.Pin), HttpStatusCode.TooManyRequests, "LOGIN_LOCKED");
        Assert.Equal(locked.GetProperty("lockedUntil").GetDateTimeOffset(), again.GetProperty("lockedUntil").GetDateTimeOffset(), TimeSpan.FromMilliseconds(1));
        Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(client, team.Owner, Team.Pin)).StatusCode);

        // Hết giờ khóa thì có lại đủ năm lần
        await ApiFixture.ExecuteAsync(api.Database, $"update staff set pin_locked_until = now() where id = '{team.Mai}'");
        var fresh = await ErrorAsync(await Team.LoginAsync(client, team.Mai, "000000"), HttpStatusCode.Unauthorized, "LOGIN_FAILED");
        Assert.Equal(4, fresh.GetProperty("attemptsLeft").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(client, team.Mai, Team.Pin)).StatusCode);
    }

    [Fact]
    public async Task CorrectPinClearsTheCount()
    {
        var team = await Team.CreateAsync(api);
        var client = api.CreateDeviceClient(team.Pos);

        foreach (var pin in new[] { "000000", "000000", Team.Pin })
            await Team.LoginAsync(client, team.Mai, pin);

        var problem = await ErrorAsync(await Team.LoginAsync(client, team.Mai, "000000"), HttpStatusCode.Unauthorized, "LOGIN_FAILED");
        Assert.Equal(4, problem.GetProperty("attemptsLeft").GetInt32());
    }

    [Fact]
    public async Task GuessingInParallelStillLocksAtFive()
    {
        var team = await Team.CreateAsync(api);

        var responses = await Task.WhenAll(Enumerable.Range(0, 20)
            .Select(i => Team.LoginAsync(api.CreateDeviceClient(team.Pos), team.Mai, $"{i:000000}")));

        Assert.Equal(4, responses.Count(r => r.StatusCode == HttpStatusCode.Unauthorized));
        Assert.Equal(16, responses.Count(r => r.StatusCode == HttpStatusCode.TooManyRequests));
    }

    [Fact]
    public async Task LoginRejectsWrongPeopleAndMachines()
    {
        var team = await Team.CreateAsync(api);
        var other = await Team.CreateAsync(api);
        var client = api.CreateDeviceClient(team.Pos);

        await ErrorAsync(await Team.LoginAsync(api.CreateDeviceClient(team.Kds), team.Mai, Team.Pin), HttpStatusCode.Forbidden, "FORBIDDEN");
        // CH-1
        await ErrorAsync(await Team.LoginAsync(client, other.Mai, Team.Pin), HttpStatusCode.NotFound, "NOT_FOUND");
        await ErrorAsync(await Team.LoginAsync(client, Guid.NewGuid(), Team.Pin), HttpStatusCode.NotFound, "NOT_FOUND");
        foreach (var pin in new[] { "", "12345", "1234567", "12345a", "123456\n" })
            await ErrorAsync(await Team.LoginAsync(client, team.Mai, pin), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
        await ApiFixture.ExecuteAsync(api.Database, $"update staff set is_active = false where id = '{team.Mai}'");
        await ErrorAsync(await Team.LoginAsync(client, team.Mai, Team.Pin), HttpStatusCode.NotFound, "NOT_FOUND");
    }

    [Fact]
    public async Task SessionEndsWithTimeDeviceOrStaff()
    {
        var team = await Team.CreateAsync(api);
        Assert.Equal(team.Mai, (await WhoAsync(api.CreateStaffClient(team.Pos, team.PosId, team.Mai)))?.Id);

        Assert.Null(await WhoAsync(api.CreateStaffClient(team.Pos, team.PosId, team.Mai, TimeSpan.FromSeconds(-1))));
        // Cookie chép từ máy khác, và cookie bịa
        Assert.Null(await WhoAsync(api.CreateStaffClient(team.Pos, Guid.NewGuid(), team.Mai)));
        var forged = api.CreateClient();
        forged.DefaultRequestHeaders.Add("Cookie", $"bvl_device={team.Pos}; bvl_staff={team.Mai}");
        Assert.Null(await WhoAsync(forged));

        await ApiFixture.ExecuteAsync(api.Database, $"update staff set is_active = false where id = '{team.Mai}'");
        Assert.Null(await WhoAsync(api.CreateStaffClient(team.Pos, team.PosId, team.Mai)));
    }

    // Khởi động lại máy chủ không làm ai bị thoát
    [Fact]
    public async Task CookieKeysAreKeptInTheDatabase()
    {
        var team = await Team.CreateAsync(api);
        await Team.LoginAsync(api.CreateDeviceClient(team.Pos), team.Mai, Team.Pin);

        Assert.True((long)(await ApiFixture.ExecuteAsync(api.Database, "select count(*) from data_protection_keys where xml like '<key %'"))! > 0);
    }

    // Endpoint chỉ có quyền "Chủ" trong docs/du-lieu-api.md không mở cho PIN, kể cả PIN của chủ.
    // Báo cáo và trang quản lý menu chưa có: endpoint nào làm sau này cũng tự vào test này
    [Fact]
    public async Task PinNeverOpensOwnerEndpoints()
    {
        var team = await Team.CreateAsync(api);
        var document = await File.ReadAllTextAsync(Path.Combine(Path.GetDirectoryName(ThisFile())!, "../../docs/du-lieu-api.md"), Ct);
        var ownerOnly = OwnerRow().Matches(document).Select(m => $"{m.Groups[1]} {Route(m.Groups[2].Value)}").ToHashSet();
        Assert.Contains("GET /api/reports/revenue", ownerOnly);
        Assert.Contains("PUT /api/products/{}", ownerOnly);

        foreach (var endpoint in api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>())
            foreach (var method in endpoint.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? [])
            {
                var route = Route("/" + endpoint.RoutePattern.RawText!.TrimStart('/'));
                if (!ownerOnly.Contains($"{method} {route}"))
                    continue;
                foreach (var staffId in new[] { team.Mai, team.Owner })
                {
                    using var request = new HttpRequestMessage(new(method), route.Replace("{}", $"{Guid.NewGuid()}", StringComparison.Ordinal));
                    var response = await api.CreateStaffClient(team.Pos, team.PosId, staffId).SendAsync(request, Ct);
                    Assert.True(response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden, $"{method} {route}: {response.StatusCode}");
                }
            }
    }

    private static string ThisFile([CallerFilePath] string path = "") => path;

    private static string Route(string path) => Parameter().Replace(path, "{}");

    [GeneratedRegex(@"^\| `(\w+) (/api/[^`]+)` \| Chủ \|", RegexOptions.Multiline)]
    private static partial Regex OwnerRow();

    [GeneratedRegex(@"\{[^}]*\}")]
    private static partial Regex Parameter();
}
