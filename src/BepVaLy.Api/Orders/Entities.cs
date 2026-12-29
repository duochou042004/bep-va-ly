using BepVaLy.Api.Data;

namespace BepVaLy.Api.Orders;

public class Order : IStoreOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid StoreId { get; init; }
    public Guid DeviceId { get; init; }
    public Guid StaffId { get; init; }
    public required string CallNumber { get; init; }
    public DateOnly BusinessDate { get; init; }
    public DateTimeOffset SoldAt { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public required string Status { get; init; }
    public required string PaymentStatus { get; init; }
    public long Subtotal { get; init; }
    public long DiscountAmount { get; init; }
    public long Total { get; init; }
    public required byte[] ContentHash { get; init; }
    public DateTimeOffset? ConfirmedAt { get; init; }
    public string? ConfirmedBy { get; init; }
    public DateTimeOffset? ReadyAt { get; init; }
    public List<OrderItem> Items { get; init; } = [];
}

public class OrderItem : IStoreOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid StoreId { get; init; }
    public Guid OrderId { get; init; }
    public short Position { get; init; }
    public Guid ProductId { get; init; }
    public Guid VariantId { get; init; }
    public required string ProductName { get; init; }
    public required string VariantName { get; init; }
    public long BasePrice { get; init; }
    public long UnitPrice { get; init; }
    public short Quantity { get; init; }
    public required string Note { get; init; }
    public DateTimeOffset? DoneAt { get; init; }
    public List<OrderItemModifier> Modifiers { get; init; } = [];
}

public class OrderItemModifier : IStoreOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid StoreId { get; init; }
    public Guid OrderItemId { get; init; }
    public Guid ModifierId { get; init; }
    public required string GroupName { get; init; }
    public required string ModifierName { get; init; }
    public long PriceDelta { get; init; }
    public bool IsDefault { get; init; }
}
