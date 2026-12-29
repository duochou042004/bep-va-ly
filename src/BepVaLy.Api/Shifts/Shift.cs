using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Shifts;

public class Shift : IStoreOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid StoreId { get; init; }
    public DateTimeOffset OpenedAt { get; init; }
    public DateTimeOffset? ClosedAt { get; init; }
    public int Version { get; init; }
}

public record ShiftSummary(Guid Id, DateTimeOffset OpenedAt, DateTimeOffset? ClosedAt, int Version);

public static class ShiftLedger
{
    public static Task<ShiftSummary?> OpenAsync(AppDbContext db, CancellationToken ct) =>
        db.Shifts.Where(s => s.ClosedAt == null)
            .Select(s => new ShiftSummary(s.Id, s.OpenedAt, s.ClosedAt, s.Version)).SingleOrDefaultAsync(ct);

    // Ghi nhận ca có thêm khoản tiền. Một câu lệnh vừa kiểm ca vừa khóa ca tới hết transaction (QD-31)
    public static async Task<IResult?> AddMoneyAsync(AppDbContext db, Guid shiftId, CancellationToken ct)
    {
        var updated = await db.Shifts.Where(s => s.Id == shiftId && s.ClosedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(s => s.Version, s => s.Version + 1), ct);
        if (updated == 1)
            return null;

        var shift = await db.Shifts.Where(s => s.Id == shiftId)
            .Select(s => new ShiftSummary(s.Id, s.OpenedAt, s.ClosedAt, s.Version)).SingleOrDefaultAsync(ct);
        return shift is null
            ? ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND")
            : ApiError.Problem(StatusCodes.Status409Conflict, "SHIFT_CLOSED", ("shift", shift));
    }
}
