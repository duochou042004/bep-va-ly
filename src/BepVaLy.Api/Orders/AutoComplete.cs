using BepVaLy.Api.Data;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Orders;

// Đơn "Sẵn sàng" quá số phút của quán thì tự "Hoàn tất" (GS-1). Chạy ngay khi khởi động, rồi mỗi 30 giây
public partial class AutoComplete(IServiceScopeFactory scopes, IHubContext<StoreHub> hub, ILogger<AutoComplete> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        do
        {
            try
            {
                await RunOnceAsync(scopes, hub, stoppingToken);
            }
            // Database đứt thì chờ lượt sau. Để lọt lỗi ra ngoài là cả API dừng
            catch (Exception error) when (!stoppingToken.IsCancellationRequested)
            {
                LogFailed(error);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    [LoggerMessage(LogLevel.Error, "Không tự hoàn tất được đơn, thử lại ở lượt sau")]
    private partial void LogFailed(Exception error);

    // Một câu update, mọi quán, giờ của database. Trùng lúc với KDS hoàn tác thì ai khóa dòng đơn trước được trước
    public static async Task RunOnceAsync(IServiceScopeFactory scopes, IHubContext<StoreHub> hub, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var stores = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.SqlQuery<Guid>($"""
            update orders o set status = 'completed', completed_at = now()
            from stores s
            where s.id = o.store_id and o.status = 'ready'
              and o.ready_at <= now() - make_interval(mins => s.auto_complete_minutes)
            returning o.store_id as "Value"
            """).ToListAsync(ct);
        foreach (var storeId in stores.Distinct())
            await hub.ChangedAsync(storeId, "orders");
    }
}
