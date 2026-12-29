using System.Security.Cryptography;
using System.Text;
using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public static class DeviceAuth
{
    private const string CookieName = "bvl_device";
    private static readonly Guid SampleTenantId = Guid.Parse("0198c000-0000-7000-8000-000000000003");
    private static readonly Guid SampleStaffId = Guid.Parse("0198c000-0000-7000-8000-000000000002");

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

    private static IResult NotRegistered() => ApiError.Problem(StatusCodes.Status401Unauthorized, "DEVICE_NOT_REGISTERED");

    // Trước T-006 người đang đăng nhập luôn là Lan của dữ liệu mẫu (QD-42)
    public static Guid? CurrentStaffId(CurrentDevice current, IHostEnvironment environment) =>
        environment.IsDevelopment() && current.TenantId == SampleTenantId ? SampleStaffId : null;

    // Quyền "Nhân viên"
    public static TBuilder RequireStaff<TBuilder>(this TBuilder builder) where TBuilder : IEndpointConventionBuilder =>
        builder.RequireDevice().AddEndpointFilter(async (context, next) =>
        {
            var services = context.HttpContext.RequestServices;
            var current = services.GetRequiredService<CurrentDevice>();
            if (current.Device!.Kind != "pos")
                return ApiError.Problem(StatusCodes.Status403Forbidden, "FORBIDDEN");
            if (CurrentStaffId(current, services.GetRequiredService<IHostEnvironment>()) is not { } staffId)
                return ApiError.Problem(StatusCodes.Status401Unauthorized, "SESSION_REQUIRED");

            current.StaffId = staffId;
            return await next(context);
        });

    // Đường tạm để nhận thiết bị mẫu trước khi có ghép máy (QD-42). T-006 bỏ
    public static void MapDevDevices(this WebApplication app)
    {
        if (!app.Environment.IsDevelopment())
            return;

        app.MapGet("/api/dev/devices/{token}", async (
            string token, AppDbContext db, HttpResponse response, CancellationToken ct) =>
        {
            if (await FindAsync(db, token, ct) is null)
                return ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");

            response.Cookies.Append(CookieName, token, new()
            {
                HttpOnly = true,
                SameSite = SameSiteMode.Strict,
                Secure = !app.Environment.IsDevelopment(),
                MaxAge = TimeSpan.FromDays(365),
            });
            return Results.Redirect("/");
        }).ExcludeFromDescription();
    }

    private static Task<Device?> FindAsync(HttpContext http) => FindAsync(
        http.RequestServices.GetRequiredService<AppDbContext>(), http.Request.Cookies[CookieName], http.RequestAborted);

    // Lúc này chưa biết tenant, nên phải bỏ bộ lọc
    private static async Task<Device?> FindAsync(AppDbContext db, string? token, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(token))
            return null;
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return await db.Devices.IgnoreQueryFilters().AsNoTracking().Include(d => d.Store)
            .SingleOrDefaultAsync(d => d.TokenHash == hash && d.RevokedAt == null, ct);
    }
}
