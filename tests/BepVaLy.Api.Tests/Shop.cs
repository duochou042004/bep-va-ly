using Microsoft.AspNetCore.Mvc.Testing;

namespace BepVaLy.Api.Tests;

// Mỗi test một quán riêng của tenant mẫu, có ca đang mở, nên số gọi và ca không đụng nhau
public sealed record Shop(Guid StoreId, Guid ShiftId, string Pos, string Kds, string Display)
{
    private const string Tenant = "0198c000-0000-7000-8000-000000000003", Lan = "0198c000-0000-7000-8000-000000000002";

    // Lan đang đăng nhập ở quầy
    public HttpClient PosClient(ApiFixture api, WebApplicationFactory<Program>? host = null) =>
        api.CreateStaffClient(Pos, StoreId, Guid.Parse(Lan), host: host);

    public static async Task<Shop> OpenAsync(ApiFixture api)
    {
        var shop = new Shop(Guid.CreateVersion7(), Guid.CreateVersion7(), $"{Guid.NewGuid()}", $"{Guid.NewGuid()}", $"{Guid.NewGuid()}");
        await ApiFixture.ExecuteAsync(api.Database, $"""
            insert into stores (id, tenant_id, name) values ('{shop.StoreId}', '{Tenant}', 'Quán thử');
            insert into devices (id, tenant_id, store_id, name, kind, call_letter, token_hash, registered_at) values
              ('{shop.StoreId}', '{Tenant}', '{shop.StoreId}', 'Quầy', 'pos', 'A', sha256('{shop.Pos}'), now()),
              (default, '{Tenant}', '{shop.StoreId}', 'Pha chế', 'kds', null, sha256('{shop.Kds}'), now()),
              (default, '{Tenant}', '{shop.StoreId}', 'Gọi số', 'display', null, sha256('{shop.Display}'), now());
            insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id)
              values ('{shop.ShiftId}', '{Tenant}', '{shop.StoreId}', 0, '{Lan}', '{shop.StoreId}')
            """);
        return shop;
    }
}
