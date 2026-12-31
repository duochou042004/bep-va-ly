using BepVaLy.Api.Data;

namespace BepVaLy.Api.Identity;

public class Device : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid StoreId { get; init; }
    public Store? Store { get; init; }
    public required string Name { get; init; }
    public required string Kind { get; init; }
    public string? CallLetter { get; init; }
    public byte[]? PairingCodeHash { get; init; }
    public DateTimeOffset? PairingExpiresAt { get; init; }
    public byte[]? TokenHash { get; init; }
    public DateTimeOffset? RegisteredAt { get; init; }
    public DateTimeOffset? RevokedAt { get; init; }
}
