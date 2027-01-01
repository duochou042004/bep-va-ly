using System.ComponentModel.DataAnnotations;
using BepVaLy.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public record AdminLoginRequest(
    [Required, StringLength(254), RegularExpression(@"[^\0]*")] string Email,
    [Required, StringLength(200)] string Password,
    [Required, RegularExpression("[0-9]{6}")] string TotpCode);

// Đăng nhập quản trị bằng mật khẩu và mã xác thực (TK-3). Không cần máy đã đăng ký
public static class AdminSession
{
    public const string RateLimit = "admin-login";
    public const string CookieName = "bvl_admin";
    public static readonly TimeSpan Lifetime = TimeSpan.FromHours(12);
    private const int MaxAttempts = 5;
    private static readonly TimeSpan LockTime = TimeSpan.FromMinutes(5);
    // Email lạ cũng phải băm một lần, để thời gian trả lời không lộ email nào có thật
    private static readonly string NobodyHash = StaffSession.Hasher.HashPassword(null!, Guid.NewGuid().ToString());

    public static void MapAdminSession(this WebApplication app)
    {
        app.MapPost("/api/admin/session", LoginAsync).RequireRateLimiting(RateLimit)
            .WithName("loginAdmin").Produces(StatusCodes.Status204NoContent);
        app.MapPost("/api/admin/session/logout", Logout).RequireOwner()
            .WithName("logoutAdmin").Produces(StatusCodes.Status204NoContent);
    }

    // Quyền "Chủ" trong docs/du-lieu-api.md. Chạy trước khi đọc thân yêu cầu, nên người lạ gửi gì cũng chỉ nhận 401
    public static TBuilder RequireOwner<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder
    {
        builder.Add(endpoint =>
        {
            var handle = endpoint.RequestDelegate!;
            endpoint.RequestDelegate = async http =>
            {
                if (await CurrentAsync(http) is not { } owner)
                {
                    await ApiError.Problem(StatusCodes.Status401Unauthorized, "SESSION_REQUIRED").ExecuteAsync(http);
                    return;
                }
                http.RequestServices.GetRequiredService<CurrentDevice>().Owner = owner;
                await handle(http);
            };
        });
        return builder;
    }

    public static string Issue(IDataProtectionProvider protection, Guid staffId, string passwordHash, TimeSpan lifetime) =>
        SessionCookie.Issue(Protector(protection), staffId, passwordHash, lifetime);

    public static IDataProtector TotpProtector(IDataProtectionProvider protection) => protection.CreateProtector("totp_secret");

    // Lúc này chưa biết tenant, nên phải bỏ bộ lọc
    private static async Task<Staff?> CurrentAsync(HttpContext http)
    {
        var protector = Protector(http.RequestServices.GetRequiredService<IDataProtectionProvider>());
        if (SessionCookie.Read(protector, http.Request.Cookies[CookieName]) is not var (staffId, stamp))
            return null;
        var owner = await http.RequestServices.GetRequiredService<AppDbContext>().Staff.IgnoreQueryFilters().AsNoTracking()
            .SingleOrDefaultAsync(s => s.Id == staffId && s.IsActive && s.Role == "owner", http.RequestAborted);
        return owner?.PasswordHash is { } hash && SessionCookie.Stamp(hash) == stamp ? owner : null;
    }

    private static async Task<IResult> LoginAsync(
        AdminLoginRequest request, AppDbContext db, TimeProvider clock, IDataProtectionProvider protection,
        HttpResponse response, IHostEnvironment environment, CancellationToken ct)
    {
        // Khóa dòng để thử nhiều lần cùng lúc vẫn bị đếm đủ
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var owner = await db.Staff
            .FromSql($"select * from staff where lower(email) = lower({request.Email.Trim()}) for update")
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(s => s.IsActive && s.PasswordHash != null && s.TotpSecret != null, ct);

        var now = clock.GetUtcNow();
        var passwordOk = StaffSession.Hasher.VerifyHashedPassword(owner!, owner?.PasswordHash ?? NobodyHash, request.Password)
            != PasswordVerificationResult.Failed;
        // Sai phần nào hay đang khóa cũng trả cùng một lỗi, để không lộ email hay mật khẩu nào đúng
        if (owner is null || owner.PasswordLockedUntil > now)
            return Failed();

        var step = Totp.Match(TotpProtector(protection).Unprotect(owner.TotpSecret!), request.TotpCode, now, owner.TotpLastStep);
        var correct = passwordOk && step is not null;
        owner.FailedPasswordAttempts = (short)(correct ? 0 : owner.FailedPasswordAttempts + 1);
        owner.PasswordLockedUntil = null;
        if (correct)
            owner.TotpLastStep = step;
        else if (owner.FailedPasswordAttempts >= MaxAttempts)
        {
            owner.FailedPasswordAttempts = 0;
            owner.PasswordLockedUntil = now + LockTime;
        }
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        if (!correct)
            return Failed();

        response.Cookies.Append(CookieName, Issue(protection, owner.Id, owner.PasswordHash!, Lifetime), DeviceAuth.Cookie(environment, Lifetime));
        return Results.NoContent();
    }

    private static IResult Logout(HttpResponse response, IHostEnvironment environment)
    {
        response.Cookies.Delete(CookieName, DeviceAuth.Cookie(environment, null));
        return Results.NoContent();
    }

    private static IResult Failed() => ApiError.Problem(StatusCodes.Status401Unauthorized, "LOGIN_FAILED");

    private static ITimeLimitedDataProtector Protector(IDataProtectionProvider protection) =>
        protection.CreateProtector(CookieName).ToTimeLimitedDataProtector();
}
