using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public class Staff : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public required string Name { get; init; }
    public required string Role { get; init; }
    public bool IsActive { get; init; }
}

public static class StaffDirectory
{
    public static Task<List<Staff>> ActiveAsync(AppDbContext db, CancellationToken ct) =>
        db.Staff.Where(s => s.IsActive).OrderBy(s => s.Name).ToListAsync(ct);
}
