using Microsoft.AspNetCore.SignalR;

namespace BepVaLy.Api;

public class StoreHub : Hub
{
    // Tin thử của khung repo (NM-4). Bỏ khi có đăng nhập và sự kiện "changed" thật.
    public override Task OnConnectedAsync() =>
        Clients.Caller.SendAsync("test", "Xin chào từ máy chủ", Context.ConnectionAborted);
}
