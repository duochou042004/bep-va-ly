using BepVaLy.Api.Data;

namespace BepVaLy.Api.Identity;

public class Store : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public required string Name { get; init; }
    public required string Address { get; init; }
    public required string Timezone { get; init; }
    public TimeSpan DayCutoff { get; init; }
    public short KdsWarnMinutes { get; init; }
    public short KdsLateMinutes { get; init; }

    // Công thức ở docs/du-lieu-api.md, mục "Quy ước dữ liệu"
    public DateOnly BusinessDateAt(DateTimeOffset time) => DateOnly.FromDateTime(
        TimeZoneInfo.ConvertTime(time, TimeZoneInfo.FindSystemTimeZoneById(Timezone)).DateTime - DayCutoff);
}
