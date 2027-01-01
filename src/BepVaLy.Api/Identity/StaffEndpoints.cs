using System.ComponentModel.DataAnnotations;
using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Identity;

public record NewStaffRequest([Required, StringLength(40), RegularExpression(@"[^\0]*")] string Name, [Required, RegularExpression("[0-9]{6}")] string Pin);
// Pin null là giữ PIN cũ. RegularExpression cho qua chuỗi rỗng, nên cần cả MinLength
public record StaffRequest([Required, StringLength(40), RegularExpression(@"[^\0]*")] string Name, [MinLength(6), RegularExpression("[0-9]{6}")] string? Pin, bool IsActive);
public record StaffRow(Guid Id, string Name, string Role, bool IsActive);

// Trang nhân viên của Chủ (TK-2). Chủ chỉ tạo được bằng lệnh trên server, xem OwnerAccount
public static class StaffEndpoints
{
    public static void MapStaff(this WebApplication app)
    {
        var staff = app.MapGroup("/api/staff").RequireOwner();
        staff.MapGet("", ListAsync).WithName("listStaff");
        staff.MapPost("", CreateAsync).WithName("createStaff").Produces<StaffRow>(StatusCodes.Status201Created);
        staff.MapPut("/{id:guid}", UpdateAsync).WithName("updateStaff").Produces<StaffRow>();
    }

    private static Task<List<StaffRow>> ListAsync(AppDbContext db, CancellationToken ct) =>
        db.Staff.OrderBy(s => s.Name).ThenBy(s => s.Id).Select(s => new StaffRow(s.Id, s.Name, s.Role, s.IsActive)).ToListAsync(ct);

    private static async Task<IResult> CreateAsync(NewStaffRequest request, AppDbContext db, CurrentDevice current, CancellationToken ct)
    {
        var staff = new Staff
        {
            Id = Guid.CreateVersion7(),
            TenantId = current.TenantId,
            Name = request.Name.Trim(),
            Role = "staff",
            IsActive = true,
            PinHash = StaffSession.HashPin(request.Pin),
        };
        db.Add(staff);
        await db.SaveChangesAsync(ct);
        return Results.Json(Row(staff), statusCode: StatusCodes.Status201Created);
    }

    // Đổi PIN hay cho nghỉ thì phiên bán hàng của người đó hết hiệu lực ngay, xem StaffSession.CurrentAsync
    private static async Task<IResult> UpdateAsync(Guid id, StaffRequest request, AppDbContext db, CancellationToken ct)
    {
        if (await db.Staff.SingleOrDefaultAsync(s => s.Id == id, ct) is not { } staff)
            return ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND");
        if (staff.Role == "owner" && !request.IsActive)
            return ApiError.Invalid("isActive", "Không cho chủ nghỉ được, vì sẽ không còn ai vào trang quản trị");

        staff.Name = request.Name.Trim();
        staff.IsActive = request.IsActive;
        if (request.Pin is not null)
        {
            staff.PinHash = StaffSession.HashPin(request.Pin);
            staff.FailedPinAttempts = 0;
            staff.PinLockedUntil = null;
        }
        await db.SaveChangesAsync(ct);
        return Results.Ok(Row(staff));
    }

    private static StaffRow Row(Staff staff) => new(staff.Id, staff.Name, staff.Role, staff.IsActive);
}
