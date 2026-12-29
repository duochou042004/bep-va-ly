using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Orders;
using Microsoft.AspNetCore.Hosting;
using Xunit;

namespace BepVaLy.Api.Tests;

public class PosStateTests(ApiFixture api)
{
    private static readonly Guid Lan = Guid.Parse("0198c000-0000-7000-8000-000000000002");

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private Task<PosState?> GetAsync(string token) =>
        api.CreateDeviceClient(token).GetFromJsonAsync<PosState>("/api/pos/state", Ct);

    // Thêm đơn thẳng vào database, để chọn được ngày kinh doanh
    private Task<object?> AddOrderAsync(Shop shop, string callNumber, DateOnly date) => ApiFixture.ExecuteAsync(api.Database, $"""
        insert into orders (id, tenant_id, store_id, device_id, staff_id, call_number, business_date, sold_at, status, subtotal, content_hash)
        select uuidv7(), tenant_id, store_id, id, '{Lan}', '{callNumber}', '{date:yyyy-MM-dd}', now(), 'in_progress', 1000, ''
        from devices where id = '{shop.StoreId}'
        """);

    [Fact]
    public async Task HasEverythingThePosNeeds()
    {
        var shop = await Shop.OpenAsync(api);
        await ApiFixture.ExecuteAsync(api.Database, $"update shifts set version = 12 where id = '{shop.ShiftId}'");

        var state = (await GetAsync(shop.Pos))!;

        Assert.Equal(DateTimeOffset.UtcNow, state.ServerTime, TimeSpan.FromMinutes(1));
        Assert.Equal(DateOnly.FromDateTime(state.ServerTime.UtcDateTime.AddHours(7 - 4)), state.BusinessDate);
        Assert.Equal(new(shop.StoreId, "Quầy", "A"), state.Device);
        Assert.Equal(new("Quán thử", "", "Asia/Ho_Chi_Minh", "04:00"), state.Store);
        Assert.Equal(["Chủ", "Lan"], state.Staff.Select(s => s.Name));
        Assert.Equal(new(Lan, "Lan", "staff"), state.CurrentStaff);
        Assert.Equal((shop.ShiftId, 12), (state.Shift!.Id, state.Shift.Version));
        Assert.Equal(0, state.LastCallNumber);
        var menu = await api.CreateDeviceClient(shop.Pos).GetFromJsonAsync<Menu>("/api/menu", Ct);
        Assert.Equal(JsonSerializer.Serialize(menu), JsonSerializer.Serialize(state.Menu));
    }

    // BH-7e: máy mất dữ liệu đếm tiếp từ số này
    [Fact]
    public async Task LastCallNumberIsTheLargestOfTodayForThisLetter()
    {
        var shop = await Shop.OpenAsync(api);
        var today = (await GetAsync(shop.Pos))!.BusinessDate;
        await AddOrderAsync(shop, "A100", today);
        await AddOrderAsync(shop, "A99", today);
        await AddOrderAsync(shop, "B200", today);
        await AddOrderAsync(shop, "A300", today.AddDays(-1));

        Assert.Equal(100, (await GetAsync(shop.Pos))!.LastCallNumber);
    }

    [Fact]
    public async Task ShiftIsNullWhenNoneIsOpen()
    {
        var shop = await Shop.OpenAsync(api);
        await ApiFixture.ExecuteAsync(api.Database, $"""
            update shifts set closed_at = now(), closed_by = opened_by, closed_device_id = opened_device_id, expected_cash = 0, counted_cash = 0
            where id = '{shop.ShiftId}'
            """);

        Assert.Null((await GetAsync(shop.Pos))!.Shift);
    }

    // CH-1. Người mặc định của QD-42 chỉ thuộc tenant mẫu
    [Fact]
    public async Task OtherTenantSeesOnlyItsOwn()
    {
        var state = (await GetAsync("test-b"))!;

        Assert.Equal("Quán B", state.Store.Name);
        Assert.Equal("B: Mai", Assert.Single(state.Staff).Name);
        Assert.Null(state.CurrentStaff);
        Assert.Equal(TenantB.ShiftId, state.Shift!.Id);
        Assert.All(state.Menu.Categories, c => Assert.StartsWith("B: ", c.Name, StringComparison.Ordinal));
    }

    [Fact]
    public async Task NobodyIsLoggedInOutsideDevelopment()
    {
        var shop = await Shop.OpenAsync(api);
        await using var production = api.WithWebHostBuilder(builder => builder.UseEnvironment("Production"));
        var client = production.CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", $"bvl_device={shop.Pos}");

        Assert.Null((await client.GetFromJsonAsync<PosState>("/api/pos/state", Ct))!.CurrentStaff);
    }

    [Fact]
    public async Task OnlyPosDevicesCanReadIt()
    {
        var shop = await Shop.OpenAsync(api);

        Assert.Equal(HttpStatusCode.Unauthorized, (await api.CreateClient().GetAsync("/api/pos/state", Ct)).StatusCode);
        foreach (var token in new[] { shop.Kds, shop.Display })
        {
            var response = await api.CreateDeviceClient(token).GetAsync("/api/pos/state", Ct);
            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
            Assert.Equal("FORBIDDEN", (await response.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("code").GetString());
        }
    }
}
