using System.ComponentModel.DataAnnotations;
using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public record DeviceRequest([Required, StringLength(40), RegularExpression(@"[^\0]*")] string Name, [Required, AllowedValues("pos", "kds", "display")] string Kind);
public record DeviceRow(Guid Id, string Name, string Kind, string? CallLetter, DateTimeOffset? RegisteredAt);
public record PairingCode(Guid DeviceId, string Code);

// Trang thiết bị của Chủ (TK-1)
public static class DeviceEndpoints
{
    public static void MapDevices(this WebApplication app)
    {
        var devices = app.MapGroup("/api/devices").RequireOwner();
        devices.MapGet("", ListAsync).WithName("listDevices");
        devices.MapPost("", CreateAsync).WithName("createDevice").Produces<PairingCode>();
        devices.MapPost("/{id:guid}/pairing-code", NewCodeAsync).WithName("createPairingCode").Produces<PairingCode>();
        devices.MapPost("/{id:guid}/revoke", RevokeAsync).WithName("revokeDevice").Produces(StatusCodes.Status204NoContent);
    }

    private static Task<List<DeviceRow>> ListAsync(AppDbContext db, CancellationToken ct) =>
        db.Devices.Where(d => d.RevokedAt == null).OrderBy(d => d.Name).ThenBy(d => d.Id)
            .Select(d => new DeviceRow(d.Id, d.Name, d.Kind, d.CallLetter, d.RegisteredAt)).ToListAsync(ct);

    private static async Task<IResult> CreateAsync(
        DeviceRequest request, AppDbContext db, CurrentDevice current, TimeProvider clock, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        // shortcut: máy mới vào quán đầu tiên của tenant, có quán thứ hai thì phải cho chọn.
        // Khóa dòng để hai máy tạo cùng lúc không lấy cùng chữ cái
        var store = await db.Set<Store>()
            .FromSql($"select * from stores where tenant_id = {current.TenantId} order by id limit 1 for update").SingleAsync(ct);
        string? letter = null;
        if (request.Kind == "pos")
        {
            var used = await db.Devices.Where(d => d.StoreId == store.Id && d.RevokedAt == null && d.CallLetter != null)
                .Select(d => d.CallLetter).ToListAsync(ct);
            letter = Enumerable.Range('A', 26).Select(c => $"{(char)c}").Except(used).FirstOrDefault();
            if (letter is null)
                return ApiError.Invalid("kind", "Đã có 26 máy bán hàng, hết chữ cái cho số gọi");
        }

        var device = new Device
        {
            Id = Guid.CreateVersion7(),
            TenantId = current.TenantId,
            StoreId = store.Id,
            Name = request.Name.Trim(),
            Kind = request.Kind,
            CallLetter = letter,
        };
        db.Add(device);
        await db.SaveChangesAsync(ct);
        var code = await Pairing.NewCodeAsync(db.Devices.Where(d => d.Id == device.Id), clock.GetUtcNow());
        await transaction.CommitAsync(ct);
        return Results.Ok(new PairingCode(device.Id, code!));
    }

    // Máy đang dùng vẫn chạy tới khi máy mới nhập mã
    private static async Task<IResult> NewCodeAsync(Guid id, AppDbContext db, TimeProvider clock) =>
        await Pairing.NewCodeAsync(db.Devices.Where(d => d.Id == id && d.RevokedAt == null), clock.GetUtcNow()) is { } code
            ? Results.Ok(new PairingCode(id, code))
            : ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");

    // Gọi lại thì giữ giờ thu hồi đầu tiên
    private static async Task<IResult> RevokeAsync(Guid id, AppDbContext db, TimeProvider clock, StoreConnections connections, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        if (await db.Devices.Where(d => d.Id == id)
            .ExecuteUpdateAsync(set => set.SetProperty(d => d.RevokedAt, d => d.RevokedAt ?? now), ct) == 0)
            return ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");
        connections.Disconnect(id);
        return Results.NoContent();
    }
}
