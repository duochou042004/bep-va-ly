namespace BepVaLy.Api.Identity;

// Thiết bị đang gọi API, mỗi yêu cầu một bản. DeviceAuth điền, AppDbContext lọc dữ liệu theo TenantId
public class CurrentDevice
{
    public Guid TenantId { get; set; }
}
