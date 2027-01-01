using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using System.Text;
using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public record PairRequest([StringLength(20)] string Code);
public record PairedDevice(string Name, string Kind);

// Ghép máy bằng mã dùng một lần (QD-32, QD-48)
public static class Pairing
{
    public const string RateLimit = "pair";
    public static readonly TimeSpan CodeLifetime = TimeSpan.FromMinutes(10);
    // Bỏ 0, 1, I, L, O vì dễ đọc nhầm khi gõ từ màn hình khác
    public const string Letters = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

    public static void MapPairing(this WebApplication app) =>
        app.MapPost("/api/devices/pair", PairAsync).RequireRateLimiting(RateLimit)
            .WithName("pairDevice").Produces<PairedDevice>();

    // Lệnh "-- pair <tên máy>". Trả null khi không có đúng một máy tên đó chưa bị thu hồi
    public static Task<string?> NewCodeAsync(AppDbContext db, string deviceName, DateTimeOffset now) =>
        NewCodeAsync(db.Devices.IgnoreQueryFilters().Where(d => d.Name == deviceName && d.RevokedAt == null), now);

    public static async Task<string?> NewCodeAsync(IQueryable<Device> devices, DateTimeOffset now)
    {
        if (await devices.CountAsync() != 1)
            return null;

        var code = RandomNumberGenerator.GetString(Letters, 8);
        var hash = Hash(code);
        await devices.ExecuteUpdateAsync(set => set
            .SetProperty(d => d.PairingCodeHash, hash)
            .SetProperty(d => d.PairingExpiresAt, now + CodeLifetime));
        return code;
    }

    private static async Task<IResult> PairAsync(
        PairRequest request, AppDbContext db, TimeProvider clock, StoreConnections connections,
        HttpResponse response, IHostEnvironment environment, CancellationToken ct)
    {
        var codeHash = Hash(request.Code.Trim().ToUpperInvariant());
        var token = RandomNumberGenerator.GetHexString(64);
        var tokenHash = DeviceAuth.Hash(token);
        var now = clock.GetUtcNow();

        // Một câu lệnh vừa kiểm vừa bỏ mã, nên hai máy gõ cùng lúc chỉ một máy được. Máy đang giữ chỗ này mất đăng ký
        var paired = await db.Devices.IgnoreQueryFilters()
            .Where(d => d.PairingCodeHash == codeHash && d.PairingExpiresAt > now && d.RevokedAt == null)
            .ExecuteUpdateAsync(set => set
                .SetProperty(d => d.TokenHash, tokenHash)
                .SetProperty(d => d.RegisteredAt, now)
                .SetProperty(d => d.PairingCodeHash, (byte[]?)null)
                .SetProperty(d => d.PairingExpiresAt, (DateTimeOffset?)null), ct);
        if (paired == 0)
            return ApiError.Problem(StatusCodes.Status400BadRequest, "PAIRING_CODE_INVALID");

        DeviceAuth.SetCookie(response, environment, token);
        var device = await db.Devices.IgnoreQueryFilters().AsNoTracking().SingleAsync(d => d.TokenHash == tokenHash, ct);
        connections.Disconnect(device.Id);
        return Results.Ok(new PairedDevice(device.Name, device.Kind));
    }

    private static byte[] Hash(string code) => SHA256.HashData(Encoding.UTF8.GetBytes(code));
}
