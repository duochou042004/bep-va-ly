using System.Collections.Concurrent;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using Microsoft.AspNetCore.SignalR;

namespace BepVaLy.Api;

// Chỉ báo "có thay đổi", màn hình tự tải lại (QD-08)
public class StoreHub(StoreConnections connections, AppDbContext db) : Hub
{
    // Server chọn nhóm theo thiết bị, client không chọn được (CH-1)
    public override async Task OnConnectedAsync()
    {
        var device = DeviceAuth.ConnectedDevice(Context.GetHttpContext()!);
        // Ghi sổ trước rồi mới kiểm lại, nên thu hồi đúng lúc này thì một trong hai bên cũng ngắt được
        connections.Add(Context, device.Id);
        if (await DeviceAuth.IsCurrentAsync(db, device, Context.ConnectionAborted))
            await Groups.AddToGroupAsync(Context.ConnectionId, Group(device.StoreId), Context.ConnectionAborted);
        else
            Context.Abort();
    }

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        connections.Remove(Context);
        return Task.CompletedTask;
    }

    internal static string Group(Guid storeId) => storeId.ToString();
}

// Kết nối đang mở của từng máy, để ngắt máy vừa mất đăng ký (TK-1).
// shortcut: chỉ biết kết nối của tiến trình này, chạy nhiều bản API cùng lúc thì phải báo qua nhau
public class StoreConnections
{
    private readonly ConcurrentDictionary<string, (Guid DeviceId, HubCallerContext Context)> _open = new();

    public void Add(HubCallerContext context, Guid deviceId) => _open[context.ConnectionId] = (deviceId, context);

    public void Remove(HubCallerContext context) => _open.TryRemove(context.ConnectionId, out _);

    // Gọi sau khi đã ghi database
    public void Disconnect(Guid deviceId)
    {
        foreach (var (_, context) in _open.Values.Where(c => c.DeviceId == deviceId))
            context.Abort();
    }
}

public record ChangedMessage(string Topic);

public static class StoreHubExtensions
{
    // Gọi sau khi commit. Không nhận CancellationToken: máy gửi yêu cầu ngắt giữa chừng thì máy khác vẫn cần tin
    public static Task ChangedAsync(this IHubContext<StoreHub> hub, Guid storeId, string topic) =>
        hub.Clients.Group(StoreHub.Group(storeId)).SendAsync("changed", new ChangedMessage(topic));
}
