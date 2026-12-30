using System.Net;
using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Text;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Orders;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BepVaLy.Api.Tests;

public class KitchenTests(ApiFixture api)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private Task<HttpResponseMessage> PutAsync(string token, string path, object? body = null) =>
        api.CreateDeviceClient(token).PutAsJsonAsync($"/api/orders/{path}", body, Ct);

    private async Task<ActiveOrders> ActiveAsync(string token) =>
        (await api.CreateDeviceClient(token).GetFromJsonAsync<ActiveOrders>("/api/orders/active", Ct))!;

    private async Task<ActiveOrder> SellAsync(Shop shop, int items = 1, bool confirm = true, string callNumber = "A01")
    {
        var request = OrderTests.Request(shop, callNumber, [.. Enumerable.Range(1, items).Select(n => OrderTests.Coffee(n))]);
        var created = await api.CreateDeviceClient(shop.Pos).PostAsJsonAsync("/api/orders", request, Ct);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        if (confirm)
            await OkAsync(await PutAsync(shop.Pos, $"{request.Id}/confirmation"));
        return await FindAsync(shop, request.Id);
    }

    private async Task<ActiveOrder> FindAsync(Shop shop, Guid id) =>
        Assert.Single((await ActiveAsync(shop.Kds)).Orders, o => o.Id == id);

    private static async Task<OrderResponse> OkAsync(HttpResponseMessage response)
    {
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync(Ct));
        return (await response.Content.ReadFromJsonAsync<OrderResponse>(Ct))!;
    }

    // KD-1, và phần KDS của BH-3
    [Fact]
    public async Task ActiveOrdersAreInOrderOfSaleWithWhatTheBaristaNeeds()
    {
        var shop = await Shop.OpenAsync(api);
        var topping = new CartModifier(Guid.Parse("0198c000-0000-7000-8000-000000000212"), "Topping", "Kem muối", 10000, false);
        var coffee = OrderTests.Coffee();
        var tea = new CartItem(Guid.Parse("0198c000-0000-7000-8000-000000000115"), "Trà đào", "M", 39000, 3, "Ít ngọt\n🧊", [topping, .. coffee.Modifiers]);
        var first = OrderTests.Request(shop, "A07", tea, coffee);
        await api.CreateDeviceClient(shop.Pos).PostAsJsonAsync("/api/orders", first, Ct);
        var second = await SellAsync(shop, callNumber: "A08");
        var gone = await SellAsync(shop, callNumber: "A09");
        await ApiFixture.ExecuteAsync(api.Database, $"""
            update orders set status = 'completed', completed_at = now() where id = '{gone.Id}';
            update stores set kds_warn_minutes = 3, kds_late_minutes = 7 where id = '{shop.StoreId}'
            """);

        // Màn hình gọi số cũng đọc được
        var active = await ActiveAsync(shop.Display);

        Assert.Equal([first.Id, second.Id], active.Orders.Select(o => o.Id));
        Assert.Equal((3, 7), (active.WarnMinutes, active.LateMinutes));
        Assert.Equal(DateTimeOffset.UtcNow, active.ServerTime, TimeSpan.FromMinutes(1));
        var order = active.Orders[0];
        Assert.Equal(("A07", "in_progress", null, null), (order.CallNumber, order.Status, order.ConfirmedAt, order.ReadyAt));
        Assert.InRange(active.ServerTime - order.CreatedAt, TimeSpan.Zero, TimeSpan.FromMinutes(1));
        Assert.Equal(["Trà đào", "Cà phê sữa đá"], order.Items.Select(i => i.ProductName));
        var item = order.Items[0];
        Assert.Equal(("M", 3, "Ít ngọt\n🧊", null), (item.VariantName, item.Quantity, item.Note, item.DoneAt));
        // Chỉ tùy chọn khác mặc định
        Assert.Equal(["Ít đường", "Kem muối"], item.Modifiers);
        Assert.NotNull(active.Orders[1].ConfirmedAt);
    }

    // KD-3
    [Fact]
    public async Task LastItemMakesOrderReadyAndUndoReopensOnlyThatItem()
    {
        var shop = await Shop.OpenAsync(api);
        var order = await SellAsync(shop, items: 2);

        var halfway = await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/items/{order.Items[0].Id}/done", new { done = true }));
        Assert.Equal("in_progress", halfway.Status);
        var finished = await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/items/{order.Items[1].Id}/done", new { done = true }));
        Assert.Equal("ready", finished.Status);
        var ready = await FindAsync(shop, order.Id);
        Assert.NotNull(ready.ReadyAt);
        Assert.Equal(ready.ReadyAt, ready.Items[1].DoneAt);
        Assert.True(ready.Items[0].DoneAt < ready.ReadyAt);

        var undone = await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = false }));

        Assert.Equal("in_progress", undone.Status);
        var reopened = await FindAsync(shop, order.Id);
        Assert.Null(reopened.ReadyAt);
        Assert.Equal([ready.Items[0].DoneAt, null], reopened.Items.Select(i => i.DoneAt));
    }

    [Fact]
    public async Task FinishingWholeOrderKeepsEarlierItemsOnUndo()
    {
        var shop = await Shop.OpenAsync(api);
        var order = await SellAsync(shop, items: 3);
        await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/items/{order.Items[1].Id}/done", new { done = true }));

        Assert.Equal("ready", (await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = true }))).Status);
        var ready = await FindAsync(shop, order.Id);
        Assert.All(ready.Items, i => Assert.NotNull(i.DoneAt));
        // Bấm lại lần nữa không đổi giờ xong
        await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = true }));
        Assert.Equal(ready.ReadyAt, (await FindAsync(shop, order.Id)).ReadyAt);

        await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = false }));
        // Hoàn tác hai lần cũng như một lần
        await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = false }));

        Assert.Equal([false, true, false], (await FindAsync(shop, order.Id)).Items.Select(i => i.DoneAt is not null));
    }

    [Fact]
    public async Task SingleItemCanBeUndoneBeforeAndAfterOrderIsReady()
    {
        var shop = await Shop.OpenAsync(api);
        var order = await SellAsync(shop, items: 2);
        var first = $"{order.Id}/items/{order.Items[0].Id}/done";
        await OkAsync(await PutAsync(shop.Kds, first, new { done = true }));
        await OkAsync(await PutAsync(shop.Kds, first, new { done = false }));
        Assert.All((await FindAsync(shop, order.Id)).Items, i => Assert.Null(i.DoneAt));

        await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = true }));
        Assert.Equal("in_progress", (await OkAsync(await PutAsync(shop.Kds, first, new { done = false }))).Status);

        var reopened = await FindAsync(shop, order.Id);
        Assert.Null(reopened.ReadyAt);
        Assert.Equal([false, true], reopened.Items.Select(i => i.DoneAt is not null));
    }

    [Fact]
    public async Task TwoScreensPressingTheSameItemGiveOneResult()
    {
        var shop = await Shop.OpenAsync(api);
        var order = await SellAsync(shop, items: 2);
        var path = $"{order.Id}/items/{order.Items[0].Id}/done";

        foreach (var response in await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => PutAsync(shop.Kds, path, new { done = true }))))
            await OkAsync(response);
        var doneAt = (await FindAsync(shop, order.Id)).Items[0].DoneAt;
        await OkAsync(await PutAsync(shop.Kds, path, new { done = true }));

        var after = await FindAsync(shop, order.Id);
        Assert.Equal(("in_progress", doneAt), (after.Status, after.Items[0].DoneAt));
    }

    // Không khóa đơn thì cả hai cùng thấy món kia chưa xong, và đơn kẹt ở "Đang làm"
    [Fact]
    public async Task LastTwoItemsPressedAtOnceStillFinishTheOrder()
    {
        var shop = await Shop.OpenAsync(api);
        for (var round = 1; round <= 10; round++)
        {
            var order = await SellAsync(shop, items: 2, callNumber: $"A{round:00}");
            foreach (var response in await Task.WhenAll(order.Items.Select(
                i => PutAsync(shop.Kds, $"{order.Id}/items/{i.Id}/done", new { done = true }))))
                await OkAsync(response);
            Assert.Equal("ready", (await FindAsync(shop, order.Id)).Status);
        }
    }

    // QD-30
    [Fact]
    public async Task UnconfirmedOrderCannotBeFinished()
    {
        var shop = await Shop.OpenAsync(api);
        var order = await SellAsync(shop, confirm: false);
        var item = $"{order.Id}/items/{order.Items[0].Id}/done";

        await OrderTests.AssertErrorAsync(await PutAsync(shop.Kds, item, new { done = true }), HttpStatusCode.Conflict, "ORDER_NOT_CONFIRMED");
        await OrderTests.AssertErrorAsync(
            await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = true }), HttpStatusCode.Conflict, "ORDER_NOT_CONFIRMED");
        Assert.Null((await FindAsync(shop, order.Id)).Items[0].DoneAt);

        // Quầy pha bấm "Không có phiếu"
        await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/confirmation"));
        Assert.Equal("ready", (await OkAsync(await PutAsync(shop.Kds, item, new { done = true }))).Status);
    }

    [Theory]
    [InlineData("status = 'completed', completed_at = now()", "completed")]
    [InlineData("status = 'cancelled', cancelled_at = now(), payment_status = 'refunded'", "cancelled")]
    public async Task FinishedOrderCannotBeChanged(string change, string status)
    {
        var shop = await Shop.OpenAsync(api);
        var order = await SellAsync(shop);
        await OkAsync(await PutAsync(shop.Kds, $"{order.Id}/ready", new { ready = true }));
        await ApiFixture.ExecuteAsync(api.Database, $"update orders set {change} where id = '{order.Id}'");
        const string Rows = "select concat_ws(' ', o.status, o.ready_at, i.done_at) from orders o join order_items i on i.order_id = o.id where o.id = ";
        var before = await ApiFixture.ExecuteAsync(api.Database, $"{Rows}'{order.Id}'");

        foreach (var (path, body) in new (string, object)[]
        {
            ($"{order.Id}/ready", new { ready = false }),
            ($"{order.Id}/ready", new { ready = true }),
            ($"{order.Id}/items/{order.Items[0].Id}/done", new { done = false }),
        })
        {
            var problem = await OrderTests.AssertErrorAsync(await PutAsync(shop.Kds, path, body), HttpStatusCode.Conflict, "INVALID_TRANSITION");
            Assert.Equal(status, problem.GetProperty("order").GetProperty("status").GetString());
        }
        Assert.Equal(before, await ApiFixture.ExecuteAsync(api.Database, $"{Rows}'{order.Id}'"));
    }

    // GS-1
    [Fact]
    public async Task ReadyOrderCompletesAfterTheMinutesOfItsStore()
    {
        var shop = await Shop.OpenAsync(api);
        var neighbour = await Shop.OpenAsync(api);
        var due = await SellAsync(shop, callNumber: "A01");
        var early = await SellAsync(shop, callNumber: "A02");
        var brewing = await SellAsync(shop, callNumber: "A03");
        var theirs = await SellAsync(neighbour);
        foreach (var (kds, id) in new[] { (shop.Kds, due.Id), (shop.Kds, early.Id), (neighbour.Kds, theirs.Id) })
            await OkAsync(await PutAsync(kds, $"{id}/ready", new { ready = true }));
        using var ours = await ConnectAsync(shop.Display);
        using var next = await ConnectAsync(neighbour.Display);
        // Quán này 3 phút, quán bên giữ mặc định 10 phút
        await ApiFixture.ExecuteAsync(api.Database, $"""
            update stores set auto_complete_minutes = 3 where id = '{shop.StoreId}';
            update orders set ready_at = now() - interval '2 minutes 30 seconds' where id = '{early.Id}';
            update orders set ready_at = now() - interval '9 minutes 30 seconds' where id = '{theirs.Id}';
            update orders set ready_at = now() - interval '3 minutes' where id = '{due.Id}'
            """);

        await AutoComplete.RunOnceAsync(
            api.Services.GetRequiredService<IServiceScopeFactory>(), api.Services.GetRequiredService<IHubContext<StoreHub>>(), Ct);

        await ours.AssertChangedAsync();
        Assert.Equal([early.Id, brewing.Id], (await ActiveAsync(shop.Display)).Orders.Select(o => o.Id));
        Assert.Equal("ready", (await FindAsync(neighbour, theirs.Id)).Status);
        Assert.Equal(true, await ApiFixture.ExecuteAsync(api.Database,
            $"select status = 'completed' and completed_at > now() - interval '1 minute' and payment_status = 'paid' from orders where id = '{due.Id}'"));
        await ours.AssertQuietAsync();
        await next.AssertQuietAsync();
        await OrderTests.AssertErrorAsync(
            await PutAsync(shop.Kds, $"{due.Id}/ready", new { ready = false }), HttpStatusCode.Conflict, "INVALID_TRANSITION");
    }

    // GS-1: khởi động lại thì chạy ngay một lượt, rồi lặp lại mỗi 30 giây. Máy chủ riêng, vì máy chủ chung cũng tự chạy
    [Fact]
    public async Task OverdueOrdersCompleteAtStartupAndEveryHalfMinute()
    {
        await using var restarted = new ApiFixture();
        Assert.Equal(0, await ApiFixture.RunApiAsync("migrate", restarted.Database));
        await ApiFixture.ExecuteAsync(restarted.Database, TenantB.Sql);
        const string Overdue = "update orders set status = 'ready', ready_at = now() - interval '1 hour' where status = 'in_progress' and store_id";
        await ApiFixture.ExecuteAsync(restarted.Database, $"{Overdue} = '{TenantB.StoreId}'");

        restarted.CreateClient().Dispose();

        async Task WaitForCompletedAsync(long count, int seconds)
        {
            var deadline = DateTime.UtcNow.AddSeconds(seconds);
            while (!count.Equals(await ApiFixture.ExecuteAsync(restarted.Database, "select count(*) from orders where status = 'completed'")))
            {
                Assert.True(DateTime.UtcNow < deadline, $"Quá {seconds} giây chưa đủ {count} đơn hoàn tất");
                await Task.Delay(100, Ct);
            }
        }
        await WaitForCompletedAsync(1, 10);
        await ApiFixture.ExecuteAsync(restarted.Database, $"{Overdue} <> '{TenantB.StoreId}'");
        await WaitForCompletedAsync(2, 35);
    }

    // CH-1, và chỉ KDS được bấm xong
    [Fact]
    public async Task OnlyKitchenScreenOfTheSameStoreCanFinishOrders()
    {
        var shop = await Shop.OpenAsync(api);
        var neighbour = await Shop.OpenAsync(api);
        var mine = await SellAsync(shop);
        var theirs = await SellAsync(neighbour);

        Assert.Equal([mine.Id], (await ActiveAsync(shop.Kds)).Orders.Select(o => o.Id));
        foreach (var path in new[]
        {
            $"{theirs.Id}/items/{theirs.Items[0].Id}/done",
            $"{mine.Id}/items/{theirs.Items[0].Id}/done",
            $"{TenantB.OrderId}/items/{Guid.NewGuid()}/done",
        })
            await OrderTests.AssertErrorAsync(await PutAsync(shop.Kds, path, new { done = true }), HttpStatusCode.NotFound, "NOT_FOUND");
        foreach (var id in new[] { theirs.Id, TenantB.OrderId, Guid.NewGuid() })
            await OrderTests.AssertErrorAsync(await PutAsync(shop.Kds, $"{id}/ready", new { ready = true }), HttpStatusCode.NotFound, "NOT_FOUND");
        foreach (var token in new[] { shop.Pos, shop.Display })
            await OrderTests.AssertErrorAsync(await PutAsync(token, $"{mine.Id}/ready", new { ready = true }), HttpStatusCode.Forbidden, "FORBIDDEN");
        await OrderTests.AssertErrorAsync(
            await PutAsync(shop.Kds, $"{mine.Id}/ready", new { }), HttpStatusCode.BadRequest, "VALIDATION_FAILED");
        await OrderTests.AssertErrorAsync(
            await api.CreateClient().GetAsync("/api/orders/active", Ct), HttpStatusCode.Unauthorized, "DEVICE_NOT_REGISTERED");
        Assert.Equal("in_progress", (await FindAsync(shop, mine.Id)).Status);
        Assert.Equal("in_progress", (await FindAsync(neighbour, theirs.Id)).Status);
    }

    // Sự kiện realtime, chỉ khi có đổi thật, và chỉ tới đúng quán (CH-1)
    [Fact]
    public async Task EveryChangeIsAnnouncedToItsOwnStoreOnly()
    {
        var shop = await Shop.OpenAsync(api);
        var neighbour = await Shop.OpenAsync(api);
        using var ours = await ConnectAsync(shop.Kds);
        using var theirs = await ConnectAsync(neighbour.Kds);

        var request = OrderTests.Request(shop);
        Task<HttpResponseMessage> Sell() => api.CreateDeviceClient(shop.Pos).PostAsJsonAsync("/api/orders", request, Ct);
        Assert.Equal(HttpStatusCode.Created, (await Sell()).StatusCode);
        await ours.AssertChangedAsync();
        await OkAsync(await Sell());
        await OkAsync(await PutAsync(shop.Pos, $"{request.Id}/confirmation"));
        await ours.AssertChangedAsync();
        await OkAsync(await PutAsync(shop.Pos, $"{request.Id}/confirmation"));
        await OkAsync(await PutAsync(shop.Kds, $"{request.Id}/ready", new { ready = true }));
        await ours.AssertChangedAsync();
        await OkAsync(await PutAsync(shop.Kds, $"{request.Id}/ready", new { ready = true }));
        await OkAsync(await PutAsync(shop.Kds, $"{request.Id}/ready", new { ready = false }));
        await ours.AssertChangedAsync();

        // Đơn của quán bên là tin đầu tiên quán bên nhận, và quán này không nhận gì thêm
        await SellAsync(neighbour, confirm: false);
        await theirs.AssertChangedAsync();
        await ours.AssertQuietAsync();
        await theirs.AssertQuietAsync();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("test-revoked")]
    public async Task HubRejectsUnregisteredDevice(string? token)
    {
        var client = token is null ? api.CreateClient() : api.CreateDeviceClient(token);

        await OrderTests.AssertErrorAsync(
            await client.PostAsync("/hubs/store/negotiate?negotiateVersion=1", null, Ct), HttpStatusCode.Unauthorized, "DEVICE_NOT_REGISTERED");
        // Bỏ qua bước negotiate cũng không vào được
        await Assert.ThrowsAnyAsync<Exception>(() => ConnectAsync(token ?? "la"));
    }

    private async Task<HubSocket> ConnectAsync(string token)
    {
        var client = api.Server.CreateWebSocketClient();
        client.ConfigureRequest = request => request.Headers.Cookie = $"bvl_device={token}";
        var hub = new HubSocket(await client.ConnectAsync(new("ws://localhost/hubs/store"), Ct));
        await hub.SendAsync("""{"protocol":"json","version":1}""");
        Assert.Equal("{}", await hub.ReceiveAsync());
        return hub;
    }

    // Giao thức JSON của SignalR: mỗi tin kết thúc bằng ký tự 0x1E, "type" 1 là sự kiện, 6 là ping
    private sealed class HubSocket(WebSocket socket) : IDisposable
    {
        private readonly Queue<string> _messages = [];
        private string _partial = "";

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

        public void Dispose() => socket.Dispose();
    }
}
