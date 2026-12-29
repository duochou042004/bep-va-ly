using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Payments;

public class Payment : IStoreOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid StoreId { get; init; }
    public Guid OrderId { get; init; }
    public Guid ShiftId { get; init; }
    public DateOnly BusinessDate { get; init; }
    public required string Method { get; init; }
    public long Amount { get; init; }
    public long? CashTendered { get; init; }
    public long? ChangeDue { get; init; }
    public Guid ConfirmedBy { get; init; }
    public DateTimeOffset PaidAt { get; init; }
}

public record PaymentSummary(Guid Id, string Method, long Amount, long? CashTendered, long? ChangeDue)
{
    public static PaymentSummary From(Payment p) => new(p.Id, p.Method, p.Amount, p.CashTendered, p.ChangeDue);
}

public static class PaymentLedger
{
    // Lưu cùng lúc với đơn, khi module gọi SaveChanges
    public static void Add(AppDbContext db, Payment payment) => db.Payments.Add(payment);

    public static async Task<PaymentSummary> OfOrderAsync(AppDbContext db, Guid orderId, CancellationToken ct) =>
        PaymentSummary.From(await db.Payments.AsNoTracking().SingleAsync(p => p.OrderId == orderId, ct));
}
