using System.Security.Cryptography;
using System.Text;
using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public static class DeviceAuth
{
    private const string CookieName = "bvl_device";

    // Quyền "Thiết bị" trong docs/du-lieu-api.md
    public static TBuilder RequireDevice<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder =>
        builder.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            if (await FindAsync(http) is not { } device)
                return NotRegistered();

            http.RequestServices.GetRequiredService<CurrentDevice>().Device = device;
            return await next(context);
        });

    // Như RequireDevice, cho hub: bộ lọc của endpoint không chạy với SignalR
    public static void RequireDeviceToConnect(this IEndpointConventionBuilder builder) =>
        builder.Add(endpoint =>
        {
            var connect = endpoint.RequestDelegate!;
            endpoint.RequestDelegate = async http =>
            {
                if (await FindAsync(http) is not { } device)
                {
                    await NotRegistered().ExecuteAsync(http);
                    return;
                }
                http.Items[typeof(Device)] = device;
                await connect(http);
            };
        });

    // Hub chạy trong scope riêng, không thấy CurrentDevice của yêu cầu mở kết nối
    public static Device ConnectedDevice(HttpContext http) => (Device)http.Items[typeof(Device)]!;

    // Máy có thể bị thu hồi hay thay máy ngay lúc đang nối vào hub
    public static Task<bool> IsCurrentAsync(AppDbContext db, Device device, CancellationToken ct) => db.Devices.IgnoreQueryFilters()
        .AnyAsync(d => d.Id == device.Id && d.TokenHash == device.TokenHash && d.RevokedAt == null, ct);

    private static IResult NotRegistered() => ApiError.Problem(StatusCodes.Status401Unauthorized, "DEVICE_NOT_REGISTERED");

    // Quyền "Nhân viên"
    public static TBuilder RequireStaff<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder =>
        builder.RequireDevice().AddEndpointFilter(async (context, next) =>
        {
            var current = context.HttpContext.RequestServices.GetRequiredService<CurrentDevice>();
            if (current.Device!.Kind != "pos")
                return ApiError.Problem(StatusCodes.Status403Forbidden, "FORBIDDEN");
            if (await StaffSession.CurrentAsync(context.HttpContext) is not { } staff)
                return ApiError.Problem(StatusCodes.Status401Unauthorized, "SESSION_REQUIRED");

            current.StaffId = staff.Id;
            return await next(context);
        });

    // shortcut: sau 365 ngày máy phải ghép lại, gia hạn mỗi lần dùng nếu quán thấy phiền
    public static void SetCookie(HttpResponse response, IHostEnvironment environment, string token) =>
        response.Cookies.Append(CookieName, token, Cookie(environment, TimeSpan.FromDays(365)));

    // Development không có HTTPS, mà tablet và TV phải vào được qua mạng nội bộ
    public static CookieOptions Cookie(IHostEnvironment environment, TimeSpan? maxAge) => new()
    {
        HttpOnly = true,
        SameSite = SameSiteMode.Strict,
        Secure = !environment.IsDevelopment(),
        MaxAge = maxAge,
    };

    public static byte[] Hash(string token) => SHA256.HashData(Encoding.UTF8.GetBytes(token));

    private static Task<Device?> FindAsync(HttpContext http) => FindAsync(
        http.RequestServices.GetRequiredService<AppDbContext>(), http.Request.Cookies[CookieName], http.RequestAborted);

    // Lúc này chưa biết tenant, nên phải bỏ bộ lọc
    private static async Task<Device?> FindAsync(AppDbContext db, string? token, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(token))
            return null;
        var hash = Hash(token);
        return await db.Devices.IgnoreQueryFilters().AsNoTracking().Include(d => d.Store)
            .SingleOrDefaultAsync(d => d.TokenHash == hash && d.RevokedAt == null, ct);
    }
}
