using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Orders;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace BepVaLy.Api.Tests;

public class OrderTests(ApiFixture api)
{
    // Mã trong seed.sql
    private static readonly Guid Staff = Id(2), CoffeeM = Id(101), CoffeeL = Id(102), Croissant = Id(133);
    private static readonly CartModifier Sugar = new(Id(201), "Đường", "Ít đường", 0, false);
    private static readonly CartModifier Ice = new(Id(206), "Đá", "Vừa đá", 0, true);

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static Guid Id(int n) => Guid.Parse($"0198c000-0000-7000-8000-{n:D12}");

    // Mỗi test một quán riêng của tenant mẫu, có ca đang mở, nên số gọi và ca không đụng nhau
    private sealed record Shop(Guid StoreId, Guid ShiftId, string Pos, string Kds, string Display);

    private async Task<Shop> OpenShopAsync()
    {
        var shop = new Shop(Guid.CreateVersion7(), Guid.CreateVersion7(), $"{Guid.NewGuid()}", $"{Guid.NewGuid()}", $"{Guid.NewGuid()}");
        await SqlAsync($"""
            insert into stores (id, tenant_id, name) values ('{shop.StoreId}', '{Id(3)}', 'Quán thử');
            insert into devices (id, tenant_id, store_id, name, kind, call_letter, token_hash, registered_at) values
              ('{shop.StoreId}', '{Id(3)}', '{shop.StoreId}', 'Quầy', 'pos', 'A', sha256('{shop.Pos}'), now()),
              (default, '{Id(3)}', '{shop.StoreId}', 'Pha chế', 'kds', null, sha256('{shop.Kds}'), now()),
              (default, '{Id(3)}', '{shop.StoreId}', 'Gọi số', 'display', null, sha256('{shop.Display}'), now());
            insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id)
              values ('{shop.ShiftId}', '{Id(3)}', '{shop.StoreId}', 0, '{Staff}', '{shop.StoreId}')
            """);
        return shop;
    }

    private Task<object?> SqlAsync(string sql) => ApiFixture.ExecuteAsync(api.Database, sql);

    private static CartItem Coffee(int quantity = 1) =>
        new(CoffeeM, "Cà phê sữa đá", "M", 29000, quantity, "", [Sugar, Ice]);

    private static OrderRequest Request(Shop shop, string callNumber = "A01", params CartItem[] items)
    {
        if (items.Length == 0)
            items = [Coffee()];
        var total = items.Sum(i => (i.BasePrice + i.Modifiers.Sum(m => m.PriceDelta)) * i.Quantity);
        return new(Guid.CreateVersion7(), callNumber, shop.ShiftId, Staff, DateTimeOffset.UtcNow, false, false,
            items, 0, null, total, new(Guid.CreateVersion7(), "cash", 500000));
    }

    private Task<HttpResponseMessage> PostAsync(Shop shop, object request) =>
        api.CreateDeviceClient(shop.Pos).PostAsJsonAsync("/api/orders", request, Ct);

    private static async Task<OrderResponse> ReadAsync(HttpResponseMessage response, HttpStatusCode status)
    {
        Assert.Equal(status, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<OrderResponse>(Ct))!;
    }

    private static async Task<JsonElement> AssertErrorAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        var body = await response.Content.ReadAsStringAsync(Ct);
        Assert.True(status == response.StatusCode, body);
        var problem = JsonDocument.Parse(body).RootElement;
        Assert.Equal(code, problem.GetProperty("code").GetString());
        return problem;
    }

    // Số đơn, số dòng, số khoản tiền và "version" của ca
    private async Task AssertSavedAsync(Shop shop, int orders) => Assert.Equal(
        $"{orders} {orders} {orders} {orders}",
        await SqlAsync($"""
            select concat_ws(' ',
              (select count(*) from orders where store_id = '{shop.StoreId}'),
              (select count(distinct order_id) from order_items where store_id = '{shop.StoreId}'),
              (select count(*) from payments where store_id = '{shop.StoreId}'),
              (select version from shifts where id = '{shop.ShiftId}'))
            """));

    [Fact]
    public async Task SavesNamesPricesAndChange()
    {
        var shop = await OpenShopAsync();
        var topping = new CartModifier(Id(212), "Topping", "Kem muối", 10000, false);
        var request = Request(shop, "A07",
            Coffee(2) with { Note = "Ít ngọt\nđể riêng đá 🧊" },
            new(Id(115), "Trà đào", "M", 39000, 3, "", [Sugar, Ice, topping]));

        var order = await ReadAsync(await PostAsync(shop, request), HttpStatusCode.Created);

        Assert.Equal((request.Id, "A07", "in_progress", "paid"), (order.Id, order.CallNumber, order.Status, order.PaymentStatus));
        Assert.Equal((205000, 0, 205000), (order.Subtotal, order.DiscountAmount, order.Total));
        Assert.Null(order.ConfirmedAt);
        Assert.Equal(DateTimeOffset.UtcNow, order.SoldAt, TimeSpan.FromMinutes(1));
        Assert.Equal(new(request.Payment.Id, "cash", 205000, 500000, 295000), order.Payment);
        Assert.Equal(
            "1|Cà phê sữa đá|M|29000|29000|2|Ít ngọt\nđể riêng đá 🧊|Đường: Ít đường 0 f, Đá: Vừa đá 0 t; "
            + "2|Trà đào|M|39000|49000|3||Đường: Ít đường 0 f, Đá: Vừa đá 0 t, Topping: Kem muối 10000 f",
            await SqlAsync($"""
                select string_agg(concat_ws('|', position, product_name, variant_name, base_price, unit_price, quantity, note, (
                  select string_agg(format('%s: %s %s %s', group_name, modifier_name, price_delta, is_default), ', ' order by modifier_id)
                  from order_item_modifiers where order_item_id = i.id)), '; ' order by position)
                from order_items i where order_id = '{request.Id}'
                """));
        await AssertSavedAsync(shop, 1);
    }

    // BH-5
    [Theory]
    [InlineData(29000, 0)]
    [InlineData(50000, 21000)]
    public async Task ChangeIsTenderedMinusTotal(long tendered, long change)
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);

        var order = await ReadAsync(
            await PostAsync(shop, request with { Payment = request.Payment with { CashTendered = tendered } }), HttpStatusCode.Created);

        Assert.Equal(change, order.Payment.ChangeDue);
    }

    // BH-7
    [Fact]
    public async Task TenIdenticalRequestsAtOnceMakeOneOrder()
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);

        var responses = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => PostAsync(shop, request)));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Equal(9, responses.Count(r => r.StatusCode == HttpStatusCode.OK));
        var bodies = await Task.WhenAll(responses.Select(r => r.Content.ReadAsStringAsync(Ct)));
        Assert.Single(bodies.Distinct());
        await AssertSavedAsync(shop, 1);
    }

    // BH-7b, và băm theo nội dung chứ không theo thứ tự trường hay khoảng trắng
    [Theory]
    [InlineData("status = 'in_progress'", "in_progress", "paid")]
    [InlineData("status = 'ready', ready_at = now()", "ready", "paid")]
    [InlineData("status = 'completed', completed_at = now()", "completed", "paid")]
    [InlineData("status = 'cancelled', cancelled_at = now(), payment_status = 'refunded'", "cancelled", "refunded")]
    public async Task ResendReturnsCurrentOrder(string change, string status, string paymentStatus)
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);
        var first = await ReadAsync(await PostAsync(shop, request), HttpStatusCode.Created);
        await SqlAsync($"update orders set {change} where id = '{request.Id}'");
        var json = JsonSerializer.SerializeToNode(request with { SoldAt = request.SoldAt.AddMinutes(5) }, JsonSerializerOptions.Web)!.AsObject();
        var reordered = new JsonObject(json.Reverse().Select(p => KeyValuePair.Create(p.Key, p.Value?.DeepClone())));

        var response = await api.CreateDeviceClient(shop.Pos).PostAsync("/api/orders",
            new StringContent(reordered.ToJsonString(new() { WriteIndented = true }), Encoding.UTF8, "application/json"), Ct);

        Assert.Equal(first with { Status = status, PaymentStatus = paymentStatus }, await ReadAsync(response, HttpStatusCode.OK));
        await AssertSavedAsync(shop, 1);
    }

    // Xếp hàng chờ khóa ca: lần gửi đầu, lệnh đóng ca, lần gửi sau. Đơn đã lưu nên lần sau không được báo SHIFT_CLOSED
    [Fact]
    public async Task ResendQueuedBehindShiftCloseStillReturnsOrder()
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);
        await using var source = NpgsqlDataSource.Create(api.Database);
        await using var connection = await source.OpenConnectionAsync(Ct);
        await using var transaction = await connection.BeginTransactionAsync(Ct);
        await using var command = connection.CreateCommand();
        command.CommandText = $"select 1 from shifts where id = '{shop.ShiftId}' for update";
        await command.ExecuteNonQueryAsync(Ct);

        var first = PostAsync(shop, request);
        await WaitForBlockedAsync(1);
        var closing = SqlAsync(CloseShift(shop));
        await WaitForBlockedAsync(2);
        var second = PostAsync(shop, request);
        await WaitForBlockedAsync(3);
        await transaction.CommitAsync(Ct);
        await closing;

        Assert.Equal(await ReadAsync(await first, HttpStatusCode.Created), await ReadAsync(await second, HttpStatusCode.OK));
        await AssertSavedAsync(shop, 1);
    }

    // Đơn đã lưu giữ mã băm cũ, nên đổi cách băm là gửi lại sẽ thành ORDER_CONFLICT
    [Fact]
    public async Task ContentHashFollowsContract()
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);
        await ReadAsync(await PostAsync(shop, request), HttpStatusCode.Created);
        var json = $$$"""
            {"callNumber":"A01","items":[{"variantId":"{{{CoffeeM}}}","productName":"C\u00E0 ph\u00EA s\u1EEFa \u0111\u00E1","variantName":"M",
            "basePrice":29000,"quantity":1,"note":"","modifiers":[
            {"modifierId":"{{{Sugar.ModifierId}}}","groupName":"\u0110\u01B0\u1EDDng","name":"\u00CDt \u0111\u01B0\u1EDDng","priceDelta":0,"isDefault":false},
            {"modifierId":"{{{Ice.ModifierId}}}","groupName":"\u0110\u00E1","name":"V\u1EEBa \u0111\u00E1","priceDelta":0,"isDefault":true}]}],
            "discountAmount":0,"total":29000,"payment":{"id":"{{{request.Payment.Id}}}","method":"cash","cashTendered":500000}}
            """.ReplaceLineEndings("");

        Assert.Equal(SHA256.HashData(Encoding.UTF8.GetBytes(json)),
            await SqlAsync($"select content_hash from orders where id = '{request.Id}'"));
    }

    // BH-7c: mọi phần của nội dung
    [Fact]
    public async Task SameIdWithOtherContentIsConflict()
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);
        var first = await ReadAsync(await PostAsync(shop, request), HttpStatusCode.Created);

        foreach (var changed in new[]
        {
            request with { Items = [Coffee(2)] },
            request with { Items = [Coffee() with { VariantId = CoffeeL }] },
            request with { Items = [Coffee() with { Note = "khác" }] },
            request with { Items = [Coffee() with { Modifiers = [Ice, Sugar] }] },
            request with { CallNumber = "A02" },
            request with { Total = 30000 },
            request with { DiscountAmount = 1000 },
            request with { Payment = request.Payment with { Method = "vietqr", CashTendered = null } },
            request with { Payment = request.Payment with { CashTendered = 29000 } },
        })
        {
            var problem = await AssertErrorAsync(await PostAsync(shop, changed), HttpStatusCode.Conflict, "ORDER_CONFLICT");
            Assert.Equal(first, problem.GetProperty("order").Deserialize<OrderResponse>(JsonSerializerOptions.Web));
        }
        await AssertSavedAsync(shop, 1);
    }

    // BH-7d
    [Fact]
    public async Task SameItemsWithOtherIdAreTwoOrders()
    {
        var shop = await OpenShopAsync();

        await ReadAsync(await PostAsync(shop, Request(shop, "A01")), HttpStatusCode.Created);
        await ReadAsync(await PostAsync(shop, Request(shop, "A02")), HttpStatusCode.Created);

        await AssertSavedAsync(shop, 2);
    }

    // BH-7e, phần đơn online
    [Theory]
    [InlineData("A02", "A09", "A10")]
    [InlineData("A02", "A99", "A100")]
    [InlineData("A99", "A100", "A101")]
    public async Task TakenCallNumberReturnsNextOne(string earlier, string taken, string next)
    {
        var shop = await OpenShopAsync();
        await ReadAsync(await PostAsync(shop, Request(shop, earlier)), HttpStatusCode.Created);
        await ReadAsync(await PostAsync(shop, Request(shop, "B500")), HttpStatusCode.Created);
        await ReadAsync(await PostAsync(shop, Request(shop, taken)), HttpStatusCode.Created);

        var second = Request(shop, taken);
        var problem = await AssertErrorAsync(await PostAsync(shop, second), HttpStatusCode.Conflict, "CALL_NUMBER_TAKEN");

        Assert.Equal(next, problem.GetProperty("nextCallNumber").GetString());
        await AssertSavedAsync(shop, 3);
        await ReadAsync(await PostAsync(shop, second with { CallNumber = next }), HttpStatusCode.Created);
    }

    // BH-2
    [Fact]
    public async Task WrongPriceReturnsNewPriceAndSavesNothing()
    {
        var shop = await OpenShopAsync();
        var milk = new CartModifier(Id(209), "Sữa", "Sữa yến mạch", 7000, false);
        var latte = new CartItem(Id(111), "Latte", "M", 45000, 2, "", [Sugar, Ice, milk]);

        var problem = await AssertErrorAsync(
            await PostAsync(shop, Request(shop, "A01", Coffee(), Coffee() with { BasePrice = 28000 }, latte)),
            HttpStatusCode.Conflict, "PRICE_CHANGED");

        Assert.Equal(29000 + 29000 + 53000 * 2, problem.GetProperty("total").GetInt64());
        var items = problem.GetProperty("items").Deserialize<List<CartProblem>>(JsonSerializerOptions.Web)!;
        Assert.Equal([(1, CoffeeM, 29000), (2, Id(111), 45000)], items.Select(i => (i.Index, i.VariantId, i.BasePrice)));
        Assert.Contains(new(milk.ModifierId, 8000), items[1].Modifiers);

        problem = await AssertErrorAsync(
            await PostAsync(shop, Request(shop) with { Total = 28999 }), HttpStatusCode.Conflict, "PRICE_CHANGED");
        Assert.Equal(29000, problem.GetProperty("total").GetInt64());
        await AssertSavedAsync(shop, 0);
    }

    // BH-8c: tạm hết, món ẩn, size ẩn, danh mục ẩn
    [Theory]
    [InlineData(117, 1)]
    [InlineData(113, 1)]
    [InlineData(901, 1)]
    [InlineData(902, 0)]
    public async Task UnavailableItemIsRejected(int variant, int modifierCount)
    {
        await SqlAsync($"""
            insert into categories (id, tenant_id, name, is_active) values ('{Id(903)}', '{Id(3)}', 'Danh mục ẩn', false) on conflict do nothing;
            insert into products (id, tenant_id, category_id, name) values ('{Id(904)}', '{Id(3)}', '{Id(903)}', 'Món cũ') on conflict do nothing;
            insert into variants (id, tenant_id, product_id, name, price, is_active) values
              ('{Id(901)}', '{Id(3)}', '{Id(401)}', 'XL', 1000, false), ('{Id(902)}', '{Id(3)}', '{Id(904)}', '', 1000, true) on conflict do nothing
            """);
        var shop = await OpenShopAsync();
        CartModifier[] modifiers = modifierCount == 0 ? [] : [Sugar, Ice];

        var problem = await AssertErrorAsync(
            await PostAsync(shop, Request(shop, "A01", Coffee(), new(Id(variant), "", "", 39000, 1, "", modifiers))),
            HttpStatusCode.Conflict, "ITEM_SOLD_OUT");

        var item = Assert.Single(problem.GetProperty("items").Deserialize<List<CartProblem>>(JsonSerializerOptions.Web)!);
        Assert.Equal((1, Id(variant)), (item.Index, item.VariantId));
        await AssertSavedAsync(shop, 0);
    }

    // BH-1
    [Fact]
    public async Task InvalidOptionsAreRejected()
    {
        await SqlAsync($"""
            insert into modifiers (id, tenant_id, group_id, name, is_active) values ('{Id(905)}', '{Id(3)}', '{Id(504)}', 'Đã ẩn', false)
            on conflict do nothing;
            insert into modifier_groups (id, tenant_id, name, is_active) values ('{Id(906)}', '{Id(3)}', 'Nhóm ẩn', false) on conflict do nothing;
            insert into modifiers (id, tenant_id, group_id, name) values ('{Id(907)}', '{Id(3)}', '{Id(906)}', 'Trong nhóm ẩn') on conflict do nothing;
            insert into product_modifier_groups (tenant_id, product_id, group_id) values ('{Id(3)}', '{Id(408)}', '{Id(906)}') on conflict do nothing
            """);
        var shop = await OpenShopAsync();
        CartModifier Other(int id) => new(Id(id), "", "", 0, false);
        CartItem Peach(params CartModifier[] toppings) => new(Id(115), "Trà đào", "M", 39000, 1, "", [Sugar, Ice, .. toppings]);
        CartModifier pearl = new(Id(210), "Topping", "Trân châu", 5000, false);

        foreach (var bad in new[]
        {
            Coffee() with { Modifiers = [Sugar] },                                   // thiếu nhóm bắt buộc
            new(Croissant, "Croissant bơ", "", 32000, 1, "", []),                    // nhóm bắt buộc không có mặc định
            Coffee() with { Modifiers = [Sugar, Other(202), Ice] },                  // vượt số tối đa
            Peach(pearl, pearl),                                                     // chọn lặp
            Peach(Other(905)),                                                       // tùy chọn đã ẩn
            Peach(Other(907)),                                                       // nhóm đã ẩn
            Coffee() with { Modifiers = [Sugar, Ice, pearl] },                       // nhóm không dùng cho món
        })
        {
            var problem = await AssertErrorAsync(
                await PostAsync(shop, Request(shop, "A01", Coffee(), bad)), HttpStatusCode.Conflict, "ITEM_OPTIONS_INVALID");
            Assert.Equal(1, Assert.Single(problem.GetProperty("items").EnumerateArray()).GetProperty("index").GetInt32());
        }
        await AssertSavedAsync(shop, 0);
    }

    private static string CloseShift(Shop shop) => $"""
        update shifts set closed_at = now(), closed_by = '{Staff}', closed_device_id = '{shop.StoreId}', expected_cash = 0, counted_cash = 0
        where id = '{shop.ShiftId}'
        """;

    [Fact]
    public async Task ClosedShiftIsRejected()
    {
        var shop = await OpenShopAsync();
        await SqlAsync(CloseShift(shop));

        var problem = await AssertErrorAsync(await PostAsync(shop, Request(shop)), HttpStatusCode.Conflict, "SHIFT_CLOSED");

        Assert.Equal(shop.ShiftId, problem.GetProperty("shift").GetProperty("id").GetGuid());
        await AssertSavedAsync(shop, 0);
    }

    // QD-31: đơn tới khi ca đang đóng dở thì phải chờ, rồi thấy ca đã đóng
    [Fact]
    public async Task ClosingShiftDuringSaleLeavesNoOrderOutsideShift()
    {
        var shop = await OpenShopAsync();
        await using var source = NpgsqlDataSource.Create(api.Database);
        await using var connection = await source.OpenConnectionAsync(Ct);
        await using var transaction = await connection.BeginTransactionAsync(Ct);
        await using var command = connection.CreateCommand();
        command.CommandText = CloseShift(shop);
        await command.ExecuteNonQueryAsync(Ct);

        var selling = PostAsync(shop, Request(shop));
        await WaitForBlockedAsync(1);
        await transaction.CommitAsync(Ct);

        await AssertErrorAsync(await selling, HttpStatusCode.Conflict, "SHIFT_CLOSED");
        await AssertSavedAsync(shop, 0);
    }

    private async Task WaitForBlockedAsync(int count)
    {
        for (var i = 0; i < 100; i++)
        {
            if ((long)(await SqlAsync("""
                select count(*) from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'
                """))! >= count)
                return;
            await Task.Delay(50, Ct);
        }
        Assert.Fail("Yêu cầu không chờ khóa của ca");
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    // QD-03
    [Theory]
    [InlineData("2027-01-05T03:59:59+07:00", "2027-01-04")]
    [InlineData("2027-01-05T04:00:00+07:00", "2027-01-05")]
    public async Task BusinessDayStartsAtCutoff(string now, string businessDate)
    {
        var shop = await OpenShopAsync();
        await using var host = api.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<TimeProvider>(new FixedClock(DateTimeOffset.Parse(now, null).ToUniversalTime()))));
        var client = host.CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", $"bvl_device={shop.Pos}");
        var request = Request(shop);

        var order = await ReadAsync(await client.PostAsJsonAsync("/api/orders", request, Ct), HttpStatusCode.Created);

        Assert.Equal(DateOnly.Parse(businessDate, null), order.BusinessDate);
        Assert.Equal(DateTimeOffset.Parse(now, null), order.SoldAt);
        Assert.Equal($"{businessDate} {businessDate}", await SqlAsync($"""
            select concat_ws(' ', o.business_date, p.business_date) from orders o join payments p on p.order_id = o.id where o.id = '{request.Id}'
            """));
    }

    // QD-30
    [Fact]
    public async Task OnlyFirstConfirmationIsRecorded()
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);
        await ReadAsync(await PostAsync(shop, request), HttpStatusCode.Created);
        Task<HttpResponseMessage> Confirm(string token) =>
            api.CreateDeviceClient(token).PutAsync($"/api/orders/{request.Id}/confirmation", null, Ct);

        await AssertErrorAsync(await Confirm(shop.Display), HttpStatusCode.Forbidden, "FORBIDDEN");
        var first = await ReadAsync(await Confirm(shop.Kds), HttpStatusCode.OK);
        var second = await ReadAsync(await Confirm(shop.Pos), HttpStatusCode.OK);

        Assert.Equal("kds", first.ConfirmedBy);
        Assert.NotNull(first.ConfirmedAt);
        Assert.Equal(first, second);
    }

    [Fact]
    public async Task ConfirmingFinishedOrderChangesNothing()
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);
        await ReadAsync(await PostAsync(shop, request), HttpStatusCode.Created);
        await SqlAsync($"update orders set status = 'completed', completed_at = now() where id = '{request.Id}'");

        var order = await ReadAsync(
            await api.CreateDeviceClient(shop.Pos).PutAsync($"/api/orders/{request.Id}/confirmation", null, Ct), HttpStatusCode.OK);

        Assert.Equal(("completed", null), (order.Status, order.ConfirmedBy));
    }

    // CH-1: tenant khác, và quán khác của cùng tenant
    [Fact]
    public async Task IdsOfOthersAreNotFound()
    {
        var shop = await OpenShopAsync();
        var neighbour = await OpenShopAsync();
        var theirs = Request(neighbour);
        await ReadAsync(await PostAsync(neighbour, theirs), HttpStatusCode.Created);
        var mine = Request(shop);

        foreach (var request in new[]
        {
            mine with { Id = TenantB.OrderId },
            mine with { Id = theirs.Id },
            mine with { ShiftId = TenantB.ShiftId },
            mine with { ShiftId = neighbour.ShiftId },
            mine with { ShiftId = Guid.NewGuid() },
            mine with { Items = [Coffee() with { VariantId = TenantB.VariantId }] },
            mine with { Items = [Coffee() with { Modifiers = [Sugar, Ice, Ice with { ModifierId = TenantB.ModifierId }] }] },
            mine with { Payment = mine.Payment with { Id = TenantB.PaymentId } },
        })
            await AssertErrorAsync(await PostAsync(shop, request), HttpStatusCode.NotFound, "NOT_FOUND");

        foreach (var id in new[] { TenantB.OrderId, theirs.Id, Guid.NewGuid() })
            await AssertErrorAsync(
                await api.CreateDeviceClient(shop.Pos).PutAsync($"/api/orders/{id}/confirmation", null, Ct), HttpStatusCode.NotFound, "NOT_FOUND");
        await AssertSavedAsync(shop, 0);
        Assert.Equal(0L, await SqlAsync($"select count(*) from orders where confirmed_at is not null and id in ('{TenantB.OrderId}', '{theirs.Id}')"));
    }

    [Fact]
    public async Task OnlyStaffOnPosCanSell()
    {
        var shop = await OpenShopAsync();
        var request = Request(shop);

        await AssertErrorAsync(await PostAsync(shop, request with { StaffId = Id(1) }), HttpStatusCode.Forbidden, "FORBIDDEN");
        await AssertErrorAsync(
            await api.CreateDeviceClient(shop.Kds).PostAsJsonAsync("/api/orders", request, Ct), HttpStatusCode.Forbidden, "FORBIDDEN");
        await AssertErrorAsync(
            await api.CreateClient().PostAsJsonAsync("/api/orders", request, Ct), HttpStatusCode.Unauthorized, "DEVICE_NOT_REGISTERED");
        // Người mặc định của QD-42 chỉ có ở Development
        await using var production = api.WithWebHostBuilder(builder => builder.UseEnvironment("Production"));
        var client = production.CreateClient();
        client.DefaultRequestHeaders.Add("Cookie", $"bvl_device={shop.Pos}");
        await AssertErrorAsync(await client.PostAsJsonAsync("/api/orders", request, Ct), HttpStatusCode.Unauthorized, "SESSION_REQUIRED");
        await AssertSavedAsync(shop, 0);
    }

    [Theory]
    [InlineData("callNumber", "\"A00\"")]
    [InlineData("callNumber", "\"\"")]
    [InlineData("callNumber", "\"A01\\n\"")]
    [InlineData("callNumber", null)]
    [InlineData("items", "[]")]
    [InlineData("items", "null")]
    [InlineData("items.0.quantity", "0")]
    [InlineData("items.0.quantity", "99999")]
    [InlineData("items.0.quantity", "1.5")]
    [InlineData("items.0.note", "\"\\u0000\"")]
    [InlineData("items.0.basePrice", null)]
    [InlineData("payment", "null")]
    [InlineData("payment.method", "\"card\"")]
    [InlineData("payment.method", "\"vietqr\"")]
    [InlineData("payment.cashTendered", "28999")]
    [InlineData("payment.cashTendered", "null")]
    [InlineData("discountAmount", "1000")]
    [InlineData("soldOffline", "true")]
    [InlineData("ticketPrinted", "true")]
    [InlineData("id", "\"x\"")]
    [InlineData("id", "\"00000000-0000-0000-0000-000000000000\"")]
    [InlineData("payment.id", "\"00000000-0000-0000-0000-000000000000\"")]
    [InlineData("items", "[null]")]
    [InlineData("items.0.modifiers", "[null]")]
    [InlineData("items.0.modifiers", "null")]
    public async Task InvalidFieldIsRejected(string path, string? value)
    {
        var shop = await OpenShopAsync();
        var json = JsonSerializer.SerializeToNode(Request(shop), JsonSerializerOptions.Web)!;
        var parts = path.Split('.');
        var parent = parts[..^1].Aggregate(json, (node, part) => int.TryParse(part, null, out var i) ? node[i]! : node[part]!);
        parent.AsObject().Remove(parts[^1]);
        if (value is not null)
            parent[parts[^1]] = JsonNode.Parse(value);

        var problem = await AssertErrorAsync(await PostAsync(shop, json), HttpStatusCode.BadRequest, "VALIDATION_FAILED");

        Assert.NotEmpty(problem.GetProperty("errors").EnumerateObject());
        await AssertSavedAsync(shop, 0);
    }

    [Theory]
    [InlineData("")]
    [InlineData("null")]
    [InlineData("{")]
    public async Task UnreadableBodyIsRejected(string body)
    {
        var shop = await OpenShopAsync();

        var response = await api.CreateDeviceClient(shop.Pos).PostAsync(
            "/api/orders", new StringContent(body, Encoding.UTF8, "application/json"), Ct);

        var problem = await AssertErrorAsync(response, HttpStatusCode.BadRequest, "VALIDATION_FAILED");
        Assert.NotEmpty(problem.GetProperty("errors").EnumerateObject());
    }

    [Fact]
    public async Task NoteLongerThan200IsRejected()
    {
        var shop = await OpenShopAsync();

        await ReadAsync(await PostAsync(shop, Request(shop, "A01", Coffee() with { Note = new('ộ', 200) })), HttpStatusCode.Created);
        await AssertErrorAsync(
            await PostAsync(shop, Request(shop, "A02", Coffee() with { Note = new('ộ', 201) })), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
    }
}
