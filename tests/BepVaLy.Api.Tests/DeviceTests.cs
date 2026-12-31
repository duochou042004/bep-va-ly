using System.Net;
using System.Net.Http.Json;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BepVaLy.Api.Tests;

// TK-1
public class DeviceTests(ApiFixture api)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private async Task<string> NewCodeAsync(Team team, string? device = null, DateTimeOffset? at = null)
    {
        using var scope = api.Services.CreateScope();
        var code = await Pairing.NewCodeAsync(
            scope.ServiceProvider.GetRequiredService<AppDbContext>(), device ?? team.PosName, at ?? DateTimeOffset.UtcNow);
        return Assert.IsType<string>(code);
    }

    private static Task<HttpResponseMessage> PairAsync(HttpClient client, string code) =>
        client.PostAsJsonAsync("/api/devices/pair", new { code }, Ct);

    private static async Task AssertInvalidAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("PAIRING_CODE_INVALID", await Team.CodeAsync(response));
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("la")]
    [InlineData("test-revoked")]
    public async Task UnregisteredDeviceIsRejected(string? token)
    {
        var client = token is null ? api.CreateClient() : api.CreateDeviceClient(token);

        var response = await client.GetAsync("/api/menu", Ct);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("DEVICE_NOT_REGISTERED", await Team.CodeAsync(response));
    }

    [Fact]
    public async Task PairingRegistersTheDeviceAndReplacesTheOldOne()
    {
        var team = await Team.CreateAsync(api);
        var code = await NewCodeAsync(team);
        // Chỉ lấy mã mới thì máy cũ vẫn chạy
        Assert.Equal(HttpStatusCode.OK, (await api.CreateDeviceClient(team.Pos).GetAsync("/api/menu", Ct)).StatusCode);

        var client = api.CreateClient();
        var response = await PairAsync(client, $" {code.ToLowerInvariant()} ");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new(team.PosName, "pos"), await response.Content.ReadFromJsonAsync<PairedDevice>(Ct));
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/pos/state", Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.CreateDeviceClient(team.Pos).GetAsync("/api/menu", Ct)).StatusCode);
    }

    [Fact]
    public async Task CodeWorksOnceEvenWhenTwoMachinesRace()
    {
        var team = await Team.CreateAsync(api);
        var code = await NewCodeAsync(team);

        var responses = await Task.WhenAll(PairAsync(api.CreateClient(), code), PairAsync(api.CreateClient(), code));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
        await AssertInvalidAsync(Assert.Single(responses, r => r.StatusCode != HttpStatusCode.OK));
    }

    [Fact]
    public async Task BadCodesAreRejected()
    {
        var team = await Team.CreateAsync(api);
        await AssertInvalidAsync(await PairAsync(api.CreateClient(), "ABCDEFGH"));

        var replaced = await NewCodeAsync(team);
        var expired = await NewCodeAsync(team, at: DateTimeOffset.UtcNow - Pairing.CodeLifetime);
        await AssertInvalidAsync(await PairAsync(api.CreateClient(), replaced));
        await AssertInvalidAsync(await PairAsync(api.CreateClient(), expired));

        var revoked = await NewCodeAsync(team);
        await ApiFixture.ExecuteAsync(api.Database, $"update devices set revoked_at = now() where id = '{team.PosId}'");
        await AssertInvalidAsync(await PairAsync(api.CreateClient(), revoked));
    }

    [Fact]
    public async Task PairCommandNeedsExactlyOneDevice()
    {
        var team = await Team.CreateAsync(api);

        Assert.Equal(0, await ApiFixture.RunApiAsync($"pair {team.PosName}", api.Database, "Production"));
        Assert.Equal(1L, await ApiFixture.ExecuteAsync(api.Database, $"""
            select count(*) from devices where id = '{team.PosId}'
              and pairing_code_hash is not null and pairing_expires_at between now() + interval '9 minutes' and now() + interval '10 minutes'
            """));
        Assert.Equal(1, await ApiFixture.RunApiAsync("pair không có máy này", api.Database));
    }

    // Máy chủ riêng, để không ăn vào lượt của test khác
    [Fact]
    public async Task PairingIsRateLimited()
    {
        await using var server = api.WithWebHostBuilder(_ => { });
        var client = server.CreateClient();
        for (var i = 0; i < 20; i++)
            await AssertInvalidAsync(await PairAsync(client, "ABCDEFGH"));

        var response = await PairAsync(client, "ABCDEFGH");

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal("RATE_LIMITED", await Team.CodeAsync(response));
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/health", Ct)).StatusCode);
    }

    // Ngoài Development mọi cookie phải có Secure. Ở Development thì không, vì tablet và TV vào qua HTTP
    [Theory]
    [InlineData("Production", true)]
    [InlineData("Staging", true)]
    [InlineData("Development", false)]
    public async Task CookiesAreSecureOutsideDevelopment(string environment, bool secure)
    {
        var team = await Team.CreateAsync(api);
        await using var server = api.WithWebHostBuilder(builder => builder.UseEnvironment(environment));

        var paired = await PairAsync(server.CreateClient(), await NewCodeAsync(team));
        var device = Assert.Single(paired.Headers.GetValues("Set-Cookie"));
        var client = server.CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", device.Split(';')[0]);
        var login = await Team.LoginAsync(client, team.Mai, Team.Pin);
        var logout = await client.PostAsync("/api/session/logout", null, Ct);

        foreach (var (name, header) in new[]
        {
            ("bvl_device", device),
            ("bvl_staff", Assert.Single(login.Headers.GetValues("Set-Cookie"))),
            ("bvl_staff", Assert.Single(logout.Headers.GetValues("Set-Cookie"))),
        })
        {
            var parts = header.Split("; ");
            Assert.StartsWith($"{name}=", parts[0], StringComparison.Ordinal);
            Assert.Contains("httponly", parts);
            Assert.Contains("samesite=strict", parts);
            Assert.Equal(secure, parts.Contains("secure"));
        }
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/dev/devices/dev-pos-a", Ct)).StatusCode);
    }
}
