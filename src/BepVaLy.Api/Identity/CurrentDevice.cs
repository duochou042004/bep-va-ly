namespace BepVaLy.Api.Identity;

// Phiên đang gọi API, mỗi yêu cầu một bản. DeviceAuth điền, AppDbContext lọc dữ liệu theo TenantId và StoreId
public class CurrentDevice
{
    public Device? Device { get; set; }
    // Người đang đăng nhập, chỉ có ở endpoint RequireStaff
    public Guid StaffId { get; set; }

    // Chủ đang đăng nhập quản trị, chỉ có ở endpoint RequireOwner. Khi đó không có Device
    public Staff? Owner { get; set; }

    // Chưa biết ai thì là Guid.Empty, không khớp quán nào
    public Guid TenantId => Device?.TenantId ?? Owner?.TenantId ?? Guid.Empty;
    public Guid StoreId => Device?.StoreId ?? Guid.Empty;
}
