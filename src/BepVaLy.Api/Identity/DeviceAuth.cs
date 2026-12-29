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
            var device = await FindAsync(
                http.RequestServices.GetRequiredService<AppDbContext>(),
                http.Request.Cookies[CookieName],
                http.RequestAborted);
            if (device is null)
                return ApiError.Problem(StatusCodes.Status401Unauthorized, "DEVICE_NOT_REGISTERED");

            http.RequestServices.GetRequiredService<CurrentDevice>().TenantId = device.TenantId;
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
        });
    }

    // Lúc này chưa biết tenant, nên phải bỏ bộ lọc
    private static async Task<Device?> FindAsync(AppDbContext db, string? token, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(token))
            return null;
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return await db.Devices.IgnoreQueryFilters().AsNoTracking()
            .SingleOrDefaultAsync(d => d.TokenHash == hash && d.RevokedAt == null, ct);
    }
}
