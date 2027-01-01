using System.Net;
using System.Net.Http.Json;
using BepVaLy.Api.Identity;
using BepVaLy.Api.Orders;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BepVaLy.Api.Tests;

// Trang thiết bị và nhân viên (TK-1, TK-2)
public class AdminPagesTests(ApiFixture api)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static async Task<DeviceRow[]> DevicesAsync(HttpClient admin) => (await admin.GetFromJsonAsync<DeviceRow[]>("/api/devices", Ct))!;
    private static async Task<StaffRow[]> StaffAsync(HttpClient admin) => (await admin.GetFromJsonAsync<StaffRow[]>("/api/staff", Ct))!;

    private static async Task<string> CreateDeviceAsync(HttpClient admin, string name, string kind)
    {
        var response = await admin.PostAsJsonAsync("/api/devices", new { name, kind }, Ct);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<PairingCode>(Ct))!.Code;
    }

    private async Task<HttpClient> PairAsync(string code)
    {
        var client = api.CreateClient();
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/devices/pair", new { code }, Ct)).StatusCode);
        return client;
    }

    private static async Task<PosCurrentStaff?> WhoAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<PosState>("/api/pos/state", Ct))!.CurrentStaff;

    private static async Task AssertErrorAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(code, await Team.CodeAsync(response));
    }

    [Fact]
    public async Task NewDevicesGetACodeAndAFreeLetter()
    {
        var team = await Team.CreateAsync(api);
        var admin = await team.AdminAsync(api);

        // Quầy của Team đang giữ chữ A. Tạo cùng lúc cũng không trùng chữ
        var codes = await Task.WhenAll(Enumerable.Range(0, 4).Select(i => CreateDeviceAsync(admin, $" Máy {i} ", "pos")));
        await CreateDeviceAsync(admin, "TV", "display");

        var devices = await DevicesAsync(admin);
        Assert.Equal(["B", "C", "D", "E"], devices.Where(d => d.Name.StartsWith("Máy ", StringComparison.Ordinal)).Select(d => d.CallLetter).Order());
        Assert.Equal(("display", null, null), devices.Where(d => d.Name == "TV").Select(d => (d.Kind, d.CallLetter, d.RegisteredAt)).Single());
        var pos = await PairAsync(codes[2]);
        Assert.Equal("Máy 2", (await pos.GetFromJsonAsync<PosState>("/api/pos/state", Ct))!.Device.Name);
        Assert.NotNull((await DevicesAsync(admin)).Single(d => d.Name == "Máy 2").RegisteredAt);

        foreach (var body in new[] { new { name = " ", kind = "pos" }, new { name = new string('a', 41), kind = "pos" }, new { name = "x", kind = "bếp" }, new { name = "x\0", kind = "pos" } })
            await AssertErrorAsync(await admin.PostAsJsonAsync("/api/devices", body, Ct), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
    }

    [Fact]
    public async Task NewCodeMovesTheDeviceToAnotherMachine()
    {
        var team = await Team.CreateAsync(api);
        var admin = await team.AdminAsync(api);
        using var old = await HubSocket.ConnectAsync(api, team.Pos);

        var response = await admin.PostAsync($"/api/devices/{team.PosId}/pairing-code", null, Ct);
        var code = (await response.Content.ReadFromJsonAsync<PairingCode>(Ct))!.Code;
        // Chỉ lấy mã thì máy cũ vẫn chạy và vẫn nhận tin
        Assert.Equal(HttpStatusCode.OK, (await api.CreateDeviceClient(team.Pos).GetAsync("/api/menu", Ct)).StatusCode);
        await old.AssertQuietAsync();

        await PairAsync(code);

        await old.AssertClosedAsync();
    }

    // Máy bị thu hồi khi đang mở phải thôi nhận tin, máy khác của quán thì vẫn nhận
    [Fact]
    public async Task RevokedDeviceLosesApiCodeAndHub()
    {
        var team = await Team.CreateAsync(api);
        var admin = await team.AdminAsync(api);
        using var revoked = await HubSocket.ConnectAsync(api, team.Pos);
        using var kept = await HubSocket.ConnectAsync(api, team.Kds);
        var codeResponse = await admin.PostAsync($"/api/devices/{team.PosId}/pairing-code", null, Ct);
        var code = (await codeResponse.Content.ReadFromJsonAsync<PairingCode>(Ct))!.Code;
        var seller = api.CreateStaffClient(team.Pos, team.PosId, team.Mai);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/devices/{team.PosId}/revoke", null, Ct)).StatusCode);
        await api.Services.GetRequiredService<IHubContext<StoreHub>>().ChangedAsync(team.TenantId, "orders");

        await kept.AssertChangedAsync();
        await revoked.AssertClosedAsync();
        await AssertErrorAsync(await seller.GetAsync("/api/pos/state", Ct), HttpStatusCode.Unauthorized, "DEVICE_NOT_REGISTERED");
        await AssertErrorAsync(await api.CreateClient().PostAsJsonAsync("/api/devices/pair", new { code }, Ct), HttpStatusCode.BadRequest, "PAIRING_CODE_INVALID");
        await AssertErrorAsync(await admin.PostAsync($"/api/devices/{team.PosId}/pairing-code", null, Ct), HttpStatusCode.NotFound, "NOT_FOUND");
        Assert.DoesNotContain(await DevicesAsync(admin), d => d.Id == team.PosId);

        // Gọi lại vẫn được, giữ giờ thu hồi đầu tiên. Chữ A dùng lại được
        var at = await ApiFixture.ExecuteAsync(api.Database, $"select revoked_at from devices where id = '{team.PosId}'");
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostAsync($"/api/devices/{team.PosId}/revoke", null, Ct)).StatusCode);
        Assert.Equal(at, await ApiFixture.ExecuteAsync(api.Database, $"select revoked_at from devices where id = '{team.PosId}'"));
        await CreateDeviceAsync(admin, "Quầy mới", "pos");
        Assert.Equal("A", (await DevicesAsync(admin)).Single(d => d.Name == "Quầy mới").CallLetter);
    }

    [Fact]
    public async Task ChangingThePinEndsThatPersonsSessions()
    {
        var team = await Team.CreateAsync(api);
        var admin = await team.AdminAsync(api);
        var mai = api.CreateStaffClient(team.Pos, team.PosId, team.Mai);
        var owner = api.CreateStaffClient(team.Pos, team.PosId, team.Owner);

        // Đổi tên thôi thì không ai bị thoát
        await admin.PutAsJsonAsync($"/api/staff/{team.Mai}", new { name = "Mai Anh", pin = (string?)null, isActive = true }, Ct);
        Assert.Equal("Mai Anh", (await WhoAsync(mai))?.Name);

        var pos = api.CreateDeviceClient(team.Pos);
        for (var i = 0; i < 5; i++)
            await Team.LoginAsync(pos, team.Mai, "000000");
        var response = await admin.PutAsJsonAsync($"/api/staff/{team.Mai}", new { name = "Mai", pin = "654321", isActive = true }, Ct);

        Assert.Equal(new(team.Mai, "Mai", "staff", true), await response.Content.ReadFromJsonAsync<StaffRow>(Ct));
        Assert.Null(await WhoAsync(mai));
        Assert.Equal(team.Owner, (await WhoAsync(owner))?.Id);
        // PIN mới vào được ngay dù đang bị khóa vì gõ sai PIN cũ
        Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(pos, team.Mai, "654321")).StatusCode);
        await AssertErrorAsync(await Team.LoginAsync(pos, team.Mai, Team.Pin), HttpStatusCode.Unauthorized, "LOGIN_FAILED");

        // Đặt lại đúng PIN cũ cũng là đổi
        await admin.PutAsJsonAsync($"/api/staff/{team.Owner}", new { name = "Chủ", pin = Team.Pin, isActive = true }, Ct);
        Assert.Null(await WhoAsync(owner));
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/staff", Ct)).StatusCode);
    }

    [Fact]
    public async Task OwnerAddsAndRestsStaffButNeverThemselves()
    {
        var team = await Team.CreateAsync(api);
        var admin = await team.AdminAsync(api);

        var created = await admin.PostAsJsonAsync("/api/staff", new { name = " Hoa ", pin = "456789" }, Ct);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var hoa = (await created.Content.ReadFromJsonAsync<StaffRow>(Ct))!;
        Assert.Equal(("Hoa", "staff", true), (hoa.Name, hoa.Role, hoa.IsActive));
        var pos = api.CreateDeviceClient(team.Pos);
        Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(pos, hoa.Id, "456789")).StatusCode);

        var session = api.CreateStaffClient(team.Pos, team.PosId, hoa.Id);
        await admin.PutAsJsonAsync($"/api/staff/{hoa.Id}", new { name = "Hoa", pin = (string?)null, isActive = false }, Ct);
        Assert.Null(await WhoAsync(session));
        await AssertErrorAsync(await Team.LoginAsync(pos, hoa.Id, "456789"), HttpStatusCode.NotFound, "NOT_FOUND");
        Assert.Contains(await StaffAsync(admin), s => s.Id == hoa.Id && !s.IsActive);

        await AssertErrorAsync(await admin.PutAsJsonAsync($"/api/staff/{team.Owner}", new { name = "Chủ", pin = (string?)null, isActive = false }, Ct),
            HttpStatusCode.BadRequest, "VALIDATION_FAILED");
        foreach (var (name, pin) in new[] { ("", "123456"), ("Hoa\0", "123456"), ("Hoa", ""), ("Hoa", "12345"), ("Hoa", "12345a") })
        {
            await AssertErrorAsync(await admin.PostAsJsonAsync("/api/staff", new { name, pin }, Ct), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
            await AssertErrorAsync(await admin.PutAsJsonAsync($"/api/staff/{hoa.Id}", new { name, pin, isActive = true }, Ct), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
        }
    }

    // CH-1
    [Fact]
    public async Task OwnerSeesAndChangesOnlyTheirOwnTenant()
    {
        var team = await Team.CreateAsync(api);
        var other = await Team.CreateAsync(api);
        var admin = await team.AdminAsync(api);

        Assert.Equal(2, (await DevicesAsync(admin)).Length);
        Assert.Equal(new HashSet<Guid> { team.Mai, team.Owner }, (await StaffAsync(admin)).Select(s => s.Id).ToHashSet());
        foreach (var response in new[]
        {
            await admin.PostAsync($"/api/devices/{other.PosId}/revoke", null, Ct),
            await admin.PostAsync($"/api/devices/{other.PosId}/pairing-code", null, Ct),
            await admin.PutAsJsonAsync($"/api/staff/{other.Mai}", new { name = "x", pin = "000000", isActive = false }, Ct),
        })
            await AssertErrorAsync(response, HttpStatusCode.NotFound, "NOT_FOUND");
        Assert.Equal(HttpStatusCode.NoContent, (await Team.LoginAsync(api.CreateDeviceClient(other.Pos), other.Mai, Team.Pin)).StatusCode);
    }
}
