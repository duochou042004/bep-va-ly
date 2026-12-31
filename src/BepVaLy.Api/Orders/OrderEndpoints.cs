using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using BepVaLy.Api.Payments;
using BepVaLy.Api.Shifts;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace BepVaLy.Api.Orders;

public record OrderRequest(
    Guid Id,
    // Tối đa 4 chữ số, để số kế tiếp luôn tính được
    [Required, RegularExpression("[A-Z](0[1-9]|[1-9][0-9]{1,3})")] string CallNumber,
    Guid ShiftId, Guid StaffId, DateTimeOffset SoldAt, bool SoldOffline, bool TicketPrinted,
    [Length(1, 100)] IReadOnlyList<CartItem> Items,
    long DiscountAmount, Guid? DiscountStaffId, long Total, PaymentRequest Payment);
public record PaymentRequest(Guid Id, [AllowedValues("cash", "vietqr")] string Method, long? CashTendered);

public record OrderResponse(
    Guid Id, string CallNumber, string Status, string PaymentStatus, DateOnly BusinessDate, DateTimeOffset SoldAt,
    DateTimeOffset? ConfirmedAt, string? ConfirmedBy, long Subtotal, long DiscountAmount, long Total, PaymentSummary Payment)
{
    public static OrderResponse From(Order o, PaymentSummary payment) => new(
        o.Id, o.CallNumber, o.Status, o.PaymentStatus, o.BusinessDate, o.SoldAt,
        o.ConfirmedAt, o.ConfirmedBy, o.Subtotal, o.DiscountAmount, o.Total, payment);
}

public static class OrderEndpoints
{
    public static void MapOrders(this WebApplication app)
    {
        app.MapPost("/api/orders", CreateAsync).RequireStaff()
            .WithName("createOrder").Produces<OrderResponse>(StatusCodes.Status201Created).Produces<OrderResponse>();
        app.MapPut("/api/orders/{id:guid}/confirmation", ConfirmAsync).RequireDevice()
            .WithName("confirmOrder").Produces<OrderResponse>();
    }

    // Thứ tự các bước ở docs/kien-truc.md, mục "Server nhận đơn"
    private static async Task<IResult> CreateAsync(
        OrderRequest request, AppDbContext db, CurrentDevice current, TimeProvider clock, IHubContext<StoreHub> hub, CancellationToken ct)
    {
        // Trình đọc JSON không kiểm phần tử null trong danh sách. Mã toàn số 0 thì EF Core tự thay bằng mã khác
        if (request.Id == Guid.Empty)
            return ApiError.Invalid("id", "Thiếu mã");
        if (request.Payment.Id == Guid.Empty)
            return ApiError.Invalid("payment.id", "Thiếu mã");
        if (request.Items.Any(i => i is null || i.Modifiers.Any(m => m is null)))
            return ApiError.Invalid("items", "Có phần tử null");
        // T-011 làm phần bán lúc mất mạng
        if (request.SoldOffline)
            return ApiError.Invalid("soldOffline", "Chưa hỗ trợ");
        if (request.TicketPrinted)
            return ApiError.Invalid("ticketPrinted", "Chưa hỗ trợ");

        var hash = SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(
            new { request.CallNumber, request.Items, request.DiscountAmount, request.Total, request.Payment },
            JsonSerializerOptions.Web));
        if (await FindAsync(db, request.Id, ct) is { } existing)
            return await ResendAsync(db, existing, hash, ct);

        var result = await SaveAsync(request, hash, db, current, clock, hub, ct);
        // Yêu cầu y hệt có thể vừa chen vào, rồi ca đóng hay giá đổi. Đơn đã lưu thì không được báo lỗi
        if (result is not IStatusCodeHttpResult { StatusCode: StatusCodes.Status201Created }
            && await FindAsync(db, request.Id, ct) is { } inserted)
            return await ResendAsync(db, inserted, hash, ct);
        return result;
    }

    private static async Task<IResult> SaveAsync(
        OrderRequest request, byte[] hash, AppDbContext db, CurrentDevice current, TimeProvider clock, IHubContext<StoreHub> hub,
        CancellationToken ct)
    {
        // Sau khi tìm đơn theo id: gửi lại đơn đã lưu vẫn được dù đã đổi người đăng nhập
        if (request.StaffId != current.StaffId)
            return ApiError.Problem(StatusCodes.Status403Forbidden, "FORBIDDEN");
        // T-015 làm VietQR, T-010 làm giảm giá
        if (request.Payment.Method != "cash")
            return ApiError.Invalid("payment.method", "Chưa hỗ trợ");
        if (request.DiscountAmount != 0 || request.DiscountStaffId is not null)
            return ApiError.Invalid("discountAmount", "Chưa hỗ trợ");
        if (request.Payment.CashTendered is not { } tendered || tendered < request.Total)
            return ApiError.Invalid("payment.cashTendered", "Phải đủ tổng tiền");

        // Cả transaction bỏ đi khi lỗi, nên không cần savepoint
        db.Database.AutoSavepointsEnabled = false;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (await ShiftLedger.AddMoneyAsync(db, request.ShiftId, ct) is { } shiftError)
            return shiftError;
        var (items, cartError) = await Pricing.PriceAsync(db, request.Items, request.Total, ct);
        if (cartError is not null)
            return cartError;

        var now = clock.GetUtcNow();
        // PostgreSQL giữ tới micro giây. Cắt sẵn để gửi lại nhận đúng giờ của lần đầu
        now = now.AddTicks(-(now.Ticks % TimeSpan.TicksPerMicrosecond));
        var device = current.Device!;
        var order = new Order
        {
            Id = request.Id,
            TenantId = device.TenantId,
            StoreId = device.StoreId,
            DeviceId = device.Id,
            StaffId = current.StaffId,
            CallNumber = request.CallNumber,
            BusinessDate = device.Store!.BusinessDateAt(now),
            SoldAt = now,
            CreatedAt = now,
            Status = "in_progress",
            PaymentStatus = "paid",
            Subtotal = request.Total,
            ContentHash = hash,
            Items = [.. items.Zip(request.Items).Select((pair, index) => new OrderItem
            {
                TenantId = device.TenantId,
                StoreId = device.StoreId,
                Position = (short)(index + 1),
                ProductId = pair.First.ProductId,
                VariantId = pair.First.VariantId,
                ProductName = pair.First.ProductName,
                VariantName = pair.First.VariantName,
                BasePrice = pair.First.BasePrice,
                UnitPrice = pair.First.UnitPrice,
                Quantity = (short)pair.Second.Quantity,
                Note = pair.Second.Note,
                Modifiers = [.. pair.First.Modifiers.Select(m => new OrderItemModifier
                {
                    TenantId = device.TenantId,
                    StoreId = device.StoreId,
                    ModifierId = m.ModifierId,
                    GroupName = m.GroupName,
                    ModifierName = m.Name,
                    PriceDelta = m.PriceDelta,
                    IsDefault = m.IsDefault,
                })],
            })],
        };
        var payment = new Payment
        {
            Id = request.Payment.Id,
            TenantId = device.TenantId,
            StoreId = device.StoreId,
            OrderId = order.Id,
            ShiftId = request.ShiftId,
            BusinessDate = order.BusinessDate,
            Method = request.Payment.Method,
            Amount = request.Total,
            CashTendered = tendered,
            ConfirmedBy = current.StaffId,
            PaidAt = now,
        };
        db.Orders.Add(order);
        PaymentLedger.Add(db, payment);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } unique)
        {
            await transaction.RollbackAsync(ct);
            // Mã đơn hay mã khoản tiền đã có, có thể của quán khác: trả như nhau để không lộ (CH-1)
            return unique.ConstraintName == "ux_orders_call_number"
                ? ApiError.Problem(StatusCodes.Status409Conflict, "CALL_NUMBER_TAKEN",
                    ("nextCallNumber", $"{device.CallLetter}{await LastCallNumberAsync(db, device.CallLetter!, order.BusinessDate, ct) + 1:00}"))
                : ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");
        }
        await transaction.CommitAsync(ct);
        await hub.ChangedAsync(device.StoreId, "orders");
        return Results.Created((string?)null, OrderResponse.From(order, PaymentSummary.From(payment)));
    }

    // Chỉ lần đầu trên đơn "Đang làm" được ghi (QD-30)
    private static async Task<IResult> ConfirmAsync(
        Guid id, AppDbContext db, CurrentDevice current, TimeProvider clock, IHubContext<StoreHub> hub, CancellationToken ct)
    {
        var kind = current.Device!.Kind;
        if (kind is not ("pos" or "kds"))
            return ApiError.Problem(StatusCodes.Status403Forbidden, "FORBIDDEN");

        var now = clock.GetUtcNow();
        var confirmed = await db.Orders.Where(o => o.Id == id && o.Status == "in_progress" && o.ConfirmedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(o => o.ConfirmedAt, now).SetProperty(o => o.ConfirmedBy, kind), ct);
        if (confirmed > 0)
            await hub.ChangedAsync(current.StoreId, "orders");
        return await FindAsync(db, id, ct) is { } order
            ? Results.Ok(await ResponseAsync(db, order, ct))
            : ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");
    }

    private static async Task<IResult> ResendAsync(AppDbContext db, Order order, byte[] hash, CancellationToken ct)
    {
        var response = await ResponseAsync(db, order, ct);
        return order.ContentHash.SequenceEqual(hash)
            ? Results.Ok(response)
            : ApiError.Problem(StatusCodes.Status409Conflict, "ORDER_CONFLICT", ("order", response));
    }

    internal static async Task<OrderResponse> ResponseAsync(AppDbContext db, Order order, CancellationToken ct) =>
        OrderResponse.From(order, await PaymentLedger.OfOrderAsync(db, order.Id, ct));

    internal static Task<Order?> FindAsync(AppDbContext db, Guid id, CancellationToken ct) =>
        db.Orders.AsNoTracking().SingleOrDefaultAsync(o => o.Id == id, ct);

    // Số lớn nhất đã dùng trong ngày theo chữ cái, chưa có đơn nào thì 0
    public static async Task<int> LastCallNumberAsync(
        AppDbContext db, string letter, DateOnly businessDate, CancellationToken ct)
    {
        // Số dài hơn là số lớn hơn: A100 sau A99
        var last = await db.Orders.Where(o => o.BusinessDate == businessDate && o.CallNumber.StartsWith(letter))
            .OrderByDescending(o => o.CallNumber.Length).ThenByDescending(o => o.CallNumber)
            .Select(o => o.CallNumber).FirstOrDefaultAsync(ct);
        return last is null ? 0 : int.Parse(last.AsSpan(1), CultureInfo.InvariantCulture);
    }
}
