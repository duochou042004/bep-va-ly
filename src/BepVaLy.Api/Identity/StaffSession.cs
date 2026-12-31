using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using BepVaLy.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

// RegularExpression cho qua chuỗi rỗng, nên cần cả Required
public record PinRequest(Guid StaffId, [Required, RegularExpression("[0-9]{6}")] string Pin);

// Đăng nhập PIN trên máy bán hàng (TK-2). Phiên nằm trọn trong cookie đã mã hóa (QD-48)
public static class StaffSession
{
    public const string CookieName = "bvl_staff";
    public static readonly TimeSpan Lifetime = TimeSpan.FromHours(12);
    private const int MaxAttempts = 5;
    private static readonly TimeSpan LockTime = TimeSpan.FromMinutes(5);
    private static readonly PasswordHasher<Staff> Hasher = new();

    public static void MapStaffSession(this WebApplication app)
    {
        app.MapPost("/api/session/pin", LoginAsync).RequireDevice()
            .WithName("loginWithPin").Produces(StatusCodes.Status204NoContent);
        app.MapPost("/api/session/logout", Logout).RequireDevice()
            .WithName("logout").Produces(StatusCodes.Status204NoContent);
    }

    public static string HashPin(string pin) => Hasher.HashPassword(null!, pin);

    // Cookie chỉ mở được trên đúng thiết bị đã đăng nhập
    public static string Issue(IDataProtectionProvider protection, Guid deviceId, Guid staffId, TimeSpan lifetime) =>
        Protector(protection, deviceId).Protect(staffId.ToString(), lifetime);

    // Người đang đăng nhập, null khi chưa có, hết phiên hoặc đã nghỉ. Gọi sau RequireDevice
    public static async Task<Staff?> CurrentAsync(HttpContext http)
    {
        if (http.Request.Cookies[CookieName] is not { } cookie)
            return null;
        var services = http.RequestServices;
        var device = services.GetRequiredService<CurrentDevice>().Device!;
        Guid staffId;
        try
        {
            staffId = Guid.Parse(Protector(services.GetRequiredService<IDataProtectionProvider>(), device.Id).Unprotect(cookie));
        }
        catch (CryptographicException)
        {
            return null;
        }
        return await services.GetRequiredService<AppDbContext>().Staff.AsNoTracking()
            .SingleOrDefaultAsync(s => s.Id == staffId && s.IsActive, http.RequestAborted);
    }

    private static async Task<IResult> LoginAsync(
        PinRequest request, AppDbContext db, CurrentDevice current, TimeProvider clock, IDataProtectionProvider protection,
        HttpResponse response, IHostEnvironment environment, CancellationToken ct)
    {
        var device = current.Device!;
        if (device.Kind != "pos")
            return ApiError.Problem(StatusCodes.Status403Forbidden, "FORBIDDEN");

        // Khóa dòng để thử nhiều PIN cùng lúc vẫn bị đếm đủ
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var staff = await db.Staff
            .FromSql($"select * from staff where id = {request.StaffId} and tenant_id = {current.TenantId} for update")
            .SingleOrDefaultAsync(s => s.IsActive, ct);
        if (staff is null)
            return ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");

        var now = clock.GetUtcNow();
        if (staff.PinLockedUntil > now)
            return Locked(staff);

        var correct = Hasher.VerifyHashedPassword(staff, staff.PinHash, request.Pin) != PasswordVerificationResult.Failed;
        staff.FailedPinAttempts = (short)(correct ? 0 : staff.FailedPinAttempts + 1);
        staff.PinLockedUntil = null;
        if (staff.FailedPinAttempts >= MaxAttempts)
        {
            staff.FailedPinAttempts = 0;
            staff.PinLockedUntil = now + LockTime;
        }
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        if (staff.PinLockedUntil is not null)
            return Locked(staff);
        if (!correct)
            return ApiError.Problem(StatusCodes.Status401Unauthorized, "LOGIN_FAILED",
                ("attemptsLeft", MaxAttempts - staff.FailedPinAttempts));

        response.Cookies.Append(CookieName, Issue(protection, device.Id, staff.Id, Lifetime), DeviceAuth.Cookie(environment, Lifetime));
        return Results.NoContent();
    }

    private static IResult Logout(HttpResponse response, IHostEnvironment environment)
    {
        response.Cookies.Delete(CookieName, DeviceAuth.Cookie(environment, null));
        return Results.NoContent();
    }

    private static IResult Locked(Staff staff) =>
        ApiError.Problem(StatusCodes.Status429TooManyRequests, "LOGIN_LOCKED", ("lockedUntil", staff.PinLockedUntil));

    private static ITimeLimitedDataProtector Protector(IDataProtectionProvider protection, Guid deviceId) =>
        protection.CreateProtector(CookieName, deviceId.ToString()).ToTimeLimitedDataProtector();
}
