using System.Globalization;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using BepVaLy.Api.Shifts;

namespace BepVaLy.Api.Orders;

public record PosState(
    DateTimeOffset ServerTime, DateOnly BusinessDate, PosDevice Device, PosStore Store, IReadOnlyList<PosStaff> Staff,
    PosCurrentStaff? CurrentStaff, PosShift? Shift, int LastCallNumber, Menu Menu);
public record PosDevice(Guid Id, string Name, string CallLetter);
public record PosStore(string Name, string Address, string Timezone, string DayCutoff);
public record PosStaff(Guid Id, string Name);
public record PosCurrentStaff(Guid Id, string Name, string Role);
public record PosShift(Guid Id, DateTimeOffset OpenedAt, int Version);

public static class PosStateEndpoints
{
    public static void MapPosState(this WebApplication app) =>
        app.MapGet("/api/pos/state", ReadAsync).RequireDevice().WithName("getPosState").Produces<PosState>();

    private static async Task<IResult> ReadAsync(
        AppDbContext db, CurrentDevice current, TimeProvider clock, IHostEnvironment environment, CancellationToken ct)
    {
        var device = current.Device!;
        if (device.Kind != "pos")
            return ApiError.Problem(StatusCodes.Status403Forbidden, "FORBIDDEN");

        var now = clock.GetUtcNow();
        var store = device.Store!;
        var businessDate = store.BusinessDateAt(now);
        var staff = await StaffDirectory.ActiveAsync(db, ct);
        var shift = await ShiftLedger.OpenAsync(db, ct);
        var staffId = DeviceAuth.CurrentStaffId(current, environment);
        return Results.Ok(new PosState(
            now,
            businessDate,
            new(device.Id, device.Name, device.CallLetter!),
            new(store.Name, store.Address, store.Timezone, store.DayCutoff.ToString(@"hh\:mm", CultureInfo.InvariantCulture)),
            [.. staff.Select(s => new PosStaff(s.Id, s.Name))],
            staff.Where(s => s.Id == staffId).Select(s => new PosCurrentStaff(s.Id, s.Name, s.Role)).SingleOrDefault(),
            shift is null ? null : new(shift.Id, shift.OpenedAt, shift.Version),
            await OrderEndpoints.LastCallNumberAsync(db, device.CallLetter!, businessDate, ct),
            await MenuEndpoints.ReadAsync(db, ct)));
    }
}
