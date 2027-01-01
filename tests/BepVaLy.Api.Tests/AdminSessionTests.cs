using System.Net;
using System.Net.Http.Json;
using System.Text;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BepVaLy.Api.Tests;

// TK-3
public sealed class AdminSessionTests(ApiFixture api) : IAsyncDisposable
{
    // Mỗi test một máy chủ, vì giới hạn 20 lần đăng nhập mỗi phút tính chung cả máy chủ
    private readonly WebApplicationFactory<Program> _server = api.WithWebHostBuilder(_ => { });

    public ValueTask DisposeAsync() => _server.DisposeAsync();

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static async Task<OwnerAccess?> ResetAsync(WebApplicationFactory<Program> host, string email)
    {
        using var scope = host.Services.CreateScope();
        return await OwnerAccount.ResetAsync(scope.ServiceProvider.GetRequiredService<AppDbContext>(),
            scope.ServiceProvider.GetRequiredService<IDataProtectionProvider>(), email, DateTimeOffset.UtcNow);
    }

    private async Task<(Team Team, OwnerAccess Access)> OwnerAsync()
    {
        var team = await Team.CreateAsync(api);
        await ApiFixture.ExecuteAsync(api.Database, $"update staff set email = '{team.Email}' where id = '{team.Owner}'");
        return (team, Assert.IsType<OwnerAccess>(await ResetAsync(api, team.Email)));
    }

    // Ứng dụng xác thực trên điện thoại của chủ: đọc lại khóa base32 rồi tính mã
    private static string Code(OwnerAccess access, int steps = 0)
    {
        var bits = string.Concat(access.TotpSecret.Select(c =>
            Convert.ToString("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".IndexOf(c, StringComparison.Ordinal), 2).PadLeft(5, '0')));
        var secret = bits.Chunk(8).Select(b => Convert.ToByte(new string(b), 2)).ToArray();
        Assert.Equal(20, secret.Length);
        return Totp.Code(secret, Totp.StepAt(DateTimeOffset.UtcNow) + steps);
    }

    private static Task<HttpResponseMessage> LoginAsync(HttpClient client, string email, string password, string totpCode) =>
        client.PostAsJsonAsync("/api/admin/session", new { email, password, totpCode }, Ct);

    private static async Task AssertFailedAsync(HttpResponseMessage response, HttpStatusCode status = HttpStatusCode.Unauthorized, string code = "LOGIN_FAILED")
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(code, await Team.CodeAsync(response));
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    // Ví dụ trong RFC 6238, phụ lục B, lấy sáu số cuối
    [Theory]
    [InlineData(59, "287082")]
    [InlineData(1111111109, "081804")]
    [InlineData(1234567890, "005924")]
    [InlineData(20000000000, "353130")]
    public void TotpFollowsTheStandard(long seconds, string code) => Assert.Equal(
        code, Totp.Code(Encoding.ASCII.GetBytes("12345678901234567890"), Totp.StepAt(DateTimeOffset.FromUnixTimeSeconds(seconds))));

    [Fact]
    public async Task PasswordAndCodeOpenTheAdminPagesUntilLogout()
    {
        var (team, access) = await OwnerAsync();
        var client = _server.CreateClient();
        await AssertFailedAsync(await client.GetAsync("/api/staff", Ct), code: "SESSION_REQUIRED");

        Assert.Equal(HttpStatusCode.NoContent,
            (await LoginAsync(client, $" {team.Email.ToUpperInvariant()} ", access.Password, Code(access))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/staff", Ct)).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsync("/api/admin/session/logout", null, Ct)).StatusCode);
        await AssertFailedAsync(await client.GetAsync("/api/staff", Ct), code: "SESSION_REQUIRED");
    }

    // Một lớp đúng là chưa đủ, và sai lớp nào cũng cùng một câu trả lời
    [Fact]
    public async Task EveryWrongPartGivesTheSameAnswer()
    {
        var (team, access) = await OwnerAsync();
        var client = _server.CreateClient();
        var wrongCode = Code(access) == "000000" ? "000001" : "000000";

        var answers = new List<string>();
        foreach (var (email, password, code) in new[]
        {
            (team.Email, access.Password, wrongCode),
            (team.Email, "sai", Code(access)),
            (team.Email, Team.Pin, Code(access)),
            ("la@example.test", access.Password, Code(access)),
        })
        {
            var response = await LoginAsync(client, email, password, code);
            await AssertFailedAsync(response);
            answers.Add(System.Text.RegularExpressions.Regex.Replace(await response.Content.ReadAsStringAsync(Ct), "\"traceId\":\"[^\"]*\"", ""));
        }
        Assert.Single(answers.Distinct());

        await AssertFailedAsync(await LoginAsync(client, team.Email, access.Password, ""), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
        // PostgreSQL không nhận ký tự NUL
        await AssertFailedAsync(await LoginAsync(client, "a\0", "x", "123456"), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
        await AssertFailedAsync(await LoginAsync(client, team.Email, "", "123456"), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
    }

    [Fact]
    public async Task CodeWorksOnceAndOnlyNearItsTime()
    {
        var (team, access) = await OwnerAsync();
        var client = _server.CreateClient();

        await AssertFailedAsync(await LoginAsync(client, team.Email, access.Password, Code(access, -3)));
        await AssertFailedAsync(await LoginAsync(client, team.Email, access.Password, Code(access, 3)));
        var code = Code(access);
        Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(client, team.Email, access.Password, code)).StatusCode);
        await AssertFailedAsync(await LoginAsync(client, team.Email, access.Password, code));
        Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(client, team.Email, access.Password, Code(access, 1))).StatusCode);
    }

    [Fact]
    public async Task FiveFailuresLockForFiveMinutesWithoutSayingSo()
    {
        var (team, access) = await OwnerAsync();
        var client = _server.CreateClient();
        await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => LoginAsync(client, team.Email, "sai", Code(access))));

        await AssertFailedAsync(await LoginAsync(client, team.Email, access.Password, Code(access)));
        Assert.Equal(true, await ApiFixture.ExecuteAsync(api.Database, $"""
            select password_locked_until between now() + interval '4 minutes' and now() + interval '5 minutes' from staff where id = '{team.Owner}'
            """));

        await ApiFixture.ExecuteAsync(api.Database, $"update staff set password_locked_until = now() where id = '{team.Owner}'");
        Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(client, team.Email, access.Password, Code(access))).StatusCode);
    }

    [Fact]
    public async Task OnlyAFreshOwnerCookieOpensOwnerEndpoints()
    {
        var team = await Team.CreateAsync(api);
        var valid = await team.AdminAsync(api);
        Assert.Equal(HttpStatusCode.OK, (await valid.GetAsync("/api/devices", Ct)).StatusCode);

        var protection = api.Services.GetRequiredService<IDataProtectionProvider>();
        var hash = (string)(await ApiFixture.ExecuteAsync(api.Database, $"select password_hash from staff where id = '{team.Owner}'"))!;
        var pinHash = (string)(await ApiFixture.ExecuteAsync(api.Database, $"select pin_hash from staff where id = '{team.Owner}'"))!;
        foreach (var cookie in new[]
        {
            AdminSession.Issue(protection, team.Owner, hash, TimeSpan.FromSeconds(-1)),
            AdminSession.Issue(protection, team.Owner, "mật khẩu cũ", AdminSession.Lifetime),
            AdminSession.Issue(protection, team.Mai, pinHash, AdminSession.Lifetime),
            StaffSession.Issue(protection, team.PosId, team.Owner, hash, StaffSession.Lifetime),
            $"{team.Owner}:{SessionCookie.Stamp(hash)}",
        })
        {
            var client = api.CreateDeviceClient($"{team.Pos}; {AdminSession.CookieName}={cookie}");
            await AssertFailedAsync(await client.GetAsync("/api/devices", Ct), code: "SESSION_REQUIRED");
        }

        await ApiFixture.ExecuteAsync(api.Database, $"update staff set is_active = false where id = '{team.Owner}'");
        await AssertFailedAsync(await valid.GetAsync("/api/devices", Ct), code: "SESSION_REQUIRED");
    }

    // Mất điện thoại: khóa và mật khẩu cũ hết dùng, trang quản trị đang mở ở máy cũ cũng bị thoát
    [Fact]
    public async Task ResetReplacesPasswordCodeAndSessions()
    {
        var (team, old) = await OwnerAsync();
        var client = _server.CreateClient();
        await LoginAsync(client, team.Email, old.Password, Code(old));
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/staff", Ct)).StatusCode);

        var fresh = Assert.IsType<OwnerAccess>(await ResetAsync(api, team.Email));

        Assert.Equal((null, null), (fresh.Pin, fresh.PairingCode));
        await AssertFailedAsync(await client.GetAsync("/api/staff", Ct), code: "SESSION_REQUIRED");
        await AssertFailedAsync(await LoginAsync(client, team.Email, old.Password, Code(fresh)));
        await AssertFailedAsync(await LoginAsync(client, team.Email, fresh.Password, Code(old, 1)));
        Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(client, team.Email, fresh.Password, Code(fresh))).StatusCode);
    }

    // Từ database trống: lệnh tạo chủ và máy, máy ghép được, chủ vào được cả hai nơi
    [Fact]
    public async Task OwnerCommandSetsUpAnEmptyDatabaseOnce()
    {
        var database = ApiFixture.NewDatabase();
        try
        {
            Assert.Equal(0, await ApiFixture.RunApiAsync("migrate", database, "Production"));
            await using var host = api.WithWebHostBuilder(builder => builder.UseSetting("ConnectionStrings:Default", database));

            var access = Assert.IsType<OwnerAccess>(await ResetAsync(host, "chu@example.test"));

            var admin = host.CreateClient();
            Assert.Equal(HttpStatusCode.NoContent, (await LoginAsync(admin, "chu@example.test", access.Password, Code(access))).StatusCode);
            var device = Assert.Single((await admin.GetFromJsonAsync<DeviceRow[]>("/api/devices", Ct))!);
            Assert.Equal((OwnerAccount.FirstDevice, "pos", "A", null), (device.Name, device.Kind, device.CallLetter, device.RegisteredAt));
            var owner = Assert.Single((await admin.GetFromJsonAsync<StaffRow[]>("/api/staff", Ct))!);
            var pos = host.CreateClient();
            Assert.Equal(HttpStatusCode.OK, (await pos.PostAsJsonAsync("/api/devices/pair", new { code = access.PairingCode }, Ct)).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(pos, owner.Id, access.Pin!)).StatusCode);

            // Gõ nhầm email thì không sinh ra chủ thứ hai. Lệnh thật, tiến trình riêng
            const string State = "select string_agg(email || password_hash, ',') || (select count(*) from tenants) from staff";
            var before = await ApiFixture.ExecuteAsync(database, State);
            Assert.Equal(1, await ApiFixture.RunApiAsync("owner khac@example.test", database, "Production"));
            Assert.Equal(1, await ApiFixture.RunApiAsync("owner khong-phai-email", database, "Production"));
            Assert.Equal(before, await ApiFixture.ExecuteAsync(database, State));
            Assert.Equal(0, await ApiFixture.RunApiAsync("owner CHU@example.test", database, "Production"));
            Assert.NotEqual(before, await ApiFixture.ExecuteAsync(database, State));
        }
        finally
        {
            await ApiFixture.DropAsync(database);
        }
    }

    // Chủ của dữ liệu mẫu chưa có email thì lệnh gắn email vào đúng người đó
    [Fact]
    public async Task OwnerCommandAdoptsTheSampleOwner()
    {
        var database = ApiFixture.NewDatabase();
        try
        {
            Assert.Equal(0, await ApiFixture.RunApiAsync("migrate", database));
            Assert.Equal(0, await ApiFixture.RunApiAsync("seed", database));
            Assert.Equal(0, await ApiFixture.RunApiAsync("owner chu@example.test", database));
            Assert.Equal("1 2 Chủ", await ApiFixture.ExecuteAsync(database, """
                select (select count(*) from tenants) || ' ' || count(*) || ' ' || max(name) filter (where email = 'chu@example.test') from staff
                """));
        }
        finally
        {
            await ApiFixture.DropAsync(database);
        }
    }

    // Máy chủ riêng, để không ăn vào lượt của test khác
    [Fact]
    public async Task LoginIsRateLimitedAndCookieIsSecure()
    {
        var (team, access) = await OwnerAsync();
        await using var server = api.WithWebHostBuilder(builder => builder.UseEnvironment("Production"));
        var client = server.CreateClient();

        var login = await LoginAsync(client, team.Email, access.Password, Code(access));
        var cookie = Assert.Single(login.Headers.GetValues("Set-Cookie")).Split("; ");
        Assert.StartsWith("bvl_admin=", cookie[0], StringComparison.Ordinal);
        Assert.Superset(new HashSet<string> { "secure", "httponly", "samesite=strict" }, cookie.ToHashSet());

        for (var i = 1; i < 20; i++)
            await AssertFailedAsync(await LoginAsync(client, "la@example.test", "sai", "000000"));
        await AssertFailedAsync(await LoginAsync(client, "la@example.test", "sai", "000000"), HttpStatusCode.TooManyRequests, "RATE_LIMITED");
        // Ghép máy có lượt riêng, không bị người dò mật khẩu chặn
        await AssertFailedAsync(await client.PostAsJsonAsync("/api/devices/pair", new { code = "ABCDEFGH" }, Ct), HttpStatusCode.BadRequest, "PAIRING_CODE_INVALID");
    }
}
