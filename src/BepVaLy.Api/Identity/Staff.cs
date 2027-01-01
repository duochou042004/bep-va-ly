using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public class Staff : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public required string Name { get; set; }
    public required string Role { get; init; }
    public bool IsActive { get; set; }
    public required string PinHash { get; set; }
    public short FailedPinAttempts { get; set; }
    public DateTimeOffset? PinLockedUntil { get; set; }
    // Từ đây xuống chỉ chủ có, để vào trang quản trị
    public string? Email { get; set; }
    public string? PasswordHash { get; set; }
    public byte[]? TotpSecret { get; set; }
    public long? TotpLastStep { get; set; }
    public short FailedPasswordAttempts { get; set; }
    public DateTimeOffset? PasswordLockedUntil { get; set; }
}

public static class StaffDirectory
{
    public static Task<List<Staff>> ActiveAsync(AppDbContext db, CancellationToken ct) =>
        db.Staff.Where(s => s.IsActive).OrderBy(s => s.Name).ToListAsync(ct);
}
