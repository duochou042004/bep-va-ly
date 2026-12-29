using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Orders;

public record ActiveOrders(DateTimeOffset ServerTime, int WarnMinutes, int LateMinutes, IReadOnlyList<ActiveOrder> Orders);
public record ActiveOrder(
    Guid Id, string CallNumber, string Status, DateTimeOffset SoldAt, DateTimeOffset CreatedAt,
    DateTimeOffset? ConfirmedAt, DateTimeOffset? ReadyAt, IReadOnlyList<ActiveItem> Items);
public record ActiveItem(
    Guid Id, string ProductName, string VariantName, int Quantity, string Note, IReadOnlyList<string> Modifiers, DateTimeOffset? DoneAt);
public record ItemDoneRequest(bool Done);
public record OrderReadyRequest(bool Ready);

public static class KitchenEndpoints
{
    public static void MapKitchen(this WebApplication app)
    {
        app.MapGet("/api/orders/active", ReadActiveAsync).RequireDevice()
            .WithName("getActiveOrders").Produces<ActiveOrders>();
        app.MapPut("/api/orders/{id:guid}/items/{itemId:guid}/done", (
                Guid id, Guid itemId, ItemDoneRequest request, AppDbContext db, CurrentDevice current,
                TimeProvider clock, IHubContext<StoreHub> hub, CancellationToken ct) =>
                MarkAsync(id, itemId, request.Done, db, current, clock, hub, ct))
            .RequireDevice().WithName("setItemDone").Produces<OrderResponse>();
        app.MapPut("/api/orders/{id:guid}/ready", (
                Guid id, OrderReadyRequest request, AppDbContext db, CurrentDevice current,
                TimeProvider clock, IHubContext<StoreHub> hub, CancellationToken ct) =>
                MarkAsync(id, null, request.Ready, db, current, clock, hub, ct))
            .RequireDevice().WithName("setOrderReady").Produces<OrderResponse>();
    }

    private static async Task<IResult> ReadActiveAsync(
        AppDbContext db, CurrentDevice current, TimeProvider clock, CancellationToken ct)
    {
        var orders = await db.Orders.Where(o => o.Status == "in_progress" || o.Status == "ready")
            .OrderBy(o => o.SoldAt).ThenBy(o => o.Id)
            .Select(o => new ActiveOrder(
                o.Id, o.CallNumber, o.Status, o.SoldAt, o.CreatedAt, o.ConfirmedAt, o.ReadyAt,
                o.Items.OrderBy(i => i.Position).Select(i => new ActiveItem(
                    i.Id, i.ProductName, i.VariantName, i.Quantity, i.Note,
                    i.Modifiers.Where(m => !m.IsDefault).OrderBy(m => m.GroupName).ThenBy(m => m.ModifierName)
                        .Select(m => m.ModifierName).ToList(),
                    i.DoneAt)).ToList()))
            .ToListAsync(ct);
        var store = current.Device!.Store!;
        return Results.Ok(new ActiveOrders(clock.GetUtcNow(), store.KdsWarnMinutes, store.KdsLateMinutes, orders));
    }

    // Một món, hoặc cả đơn khi itemId là null. Đã đúng như yêu cầu thì trả 200 mà không đổi gì, nên hai KDS cùng bấm vẫn đúng
    private static async Task<IResult> MarkAsync(
        Guid id, Guid? itemId, bool done, AppDbContext db, CurrentDevice current,
        TimeProvider clock, IHubContext<StoreHub> hub, CancellationToken ct)
    {
        if (current.Device!.Kind != "kds")
            return ApiError.Problem(StatusCodes.Status403Forbidden, "FORBIDDEN");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // Khóa dòng đơn, để hai món cuối bấm cùng lúc vẫn có một lần thấy đơn đã xong hết
        var order = await db.Orders
            .FromSql($"select * from orders where id = {id} and store_id = {current.StoreId} for update")
            .AsNoTracking().SingleOrDefaultAsync(ct);
        var items = await db.Set<OrderItem>().AsNoTracking().Where(i => i.OrderId == id).ToListAsync(ct);
        if (order is null || (itemId is not null && items.All(i => i.Id != itemId)))
            return ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");
        if (order.Status is not ("in_progress" or "ready"))
            return ApiError.Problem(StatusCodes.Status409Conflict, "INVALID_TRANSITION",
                ("order", await OrderEndpoints.ResponseAsync(db, order, ct)));

        // Hoàn tác cả đơn chỉ bỏ những món xong đúng lúc đơn xong (KD-3)
        var changing = items
            .Where(i => i.DoneAt is null == done
                && (itemId is null ? done || i.DoneAt == order.ReadyAt : i.Id == itemId))
            .Select(i => i.Id).ToList();
        if (changing.Count == 0)
            return Results.Ok(await OrderEndpoints.ResponseAsync(db, order, ct));
        if (done && order.ConfirmedAt is null)
            return ApiError.Problem(StatusCodes.Status409Conflict, "ORDER_NOT_CONFIRMED");

        DateTimeOffset? doneAt = done ? clock.GetUtcNow() : null;
        await db.Set<OrderItem>().Where(i => changing.Contains(i.Id))
            .ExecuteUpdateAsync(set => set.SetProperty(i => i.DoneAt, doneAt), ct);
        var status = done && changing.Count == items.Count(i => i.DoneAt is null) ? "ready" : "in_progress";
        if (status != order.Status)
            await db.Orders.Where(o => o.Id == id).ExecuteUpdateAsync(
                set => set.SetProperty(o => o.Status, status).SetProperty(o => o.ReadyAt, doneAt), ct);
        await transaction.CommitAsync(ct);

        await hub.ChangedAsync(current.StoreId, "orders");
        return Results.Ok(await OrderEndpoints.ResponseAsync(db, (await OrderEndpoints.FindAsync(db, id, ct))!, ct));
    }
}
