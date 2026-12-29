namespace BepVaLy.Api.Identity;

// Phiên đang gọi API, mỗi yêu cầu một bản. DeviceAuth điền, AppDbContext lọc dữ liệu theo TenantId và StoreId
public class CurrentDevice
{
    public Device? Device { get; set; }
    // Người đang đăng nhập, chỉ có ở endpoint RequireStaff
    public Guid StaffId { get; set; }

    // Chưa biết thiết bị thì là Guid.Empty, không khớp quán nào
    public Guid TenantId => Device?.TenantId ?? Guid.Empty;
    public Guid StoreId => Device?.StoreId ?? Guid.Empty;
}
