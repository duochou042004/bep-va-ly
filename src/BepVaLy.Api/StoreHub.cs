using BepVaLy.Api.Identity;
using Microsoft.AspNetCore.SignalR;

namespace BepVaLy.Api;

// Chỉ báo "có thay đổi", màn hình tự tải lại (QD-08)
public class StoreHub : Hub
{
    // Server chọn nhóm theo thiết bị, client không chọn được (CH-1)
    public override Task OnConnectedAsync() => Groups.AddToGroupAsync(
        Context.ConnectionId, Group(DeviceAuth.ConnectedDevice(Context.GetHttpContext()!).StoreId), Context.ConnectionAborted);

    internal static string Group(Guid storeId) => storeId.ToString();
}

public record ChangedMessage(string Topic);

public static class StoreHubExtensions
{
    // Gọi sau khi commit. Không nhận CancellationToken: máy gửi yêu cầu ngắt giữa chừng thì máy khác vẫn cần tin
    public static Task ChangedAsync(this IHubContext<StoreHub> hub, Guid storeId, string topic) =>
        hub.Clients.Group(StoreHub.Group(storeId)).SendAsync("changed", new ChangedMessage(topic));
}
