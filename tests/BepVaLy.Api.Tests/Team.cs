using System.Net.Http.Json;
using System.Text.Json;
using BepVaLy.Api.Identity;
using Xunit;

namespace BepVaLy.Api.Tests;

// Mỗi test một tenant riêng, để khóa PIN và ghép máy không đụng người và máy của test khác
public sealed record Team(Guid TenantId, Guid PosId, string PosName, string Pos, string Kds, Guid Mai, Guid Owner)
{
    public const string Pin = "123456";
    private static readonly string PinHash = StaffSession.HashPin(Pin);

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public static async Task<Team> CreateAsync(ApiFixture api)
    {
        var team = new Team(Guid.CreateVersion7(), Guid.CreateVersion7(), $"Quầy {Guid.NewGuid()}", $"{Guid.NewGuid()}", $"{Guid.NewGuid()}",
            Guid.CreateVersion7(), Guid.CreateVersion7());
        await ApiFixture.ExecuteAsync(api.Database, $"""
            insert into tenants (id, name) values ('{team.TenantId}', 'Tenant thử');
            insert into stores (id, tenant_id, name) values ('{team.TenantId}', '{team.TenantId}', 'Quán thử');
            insert into devices (id, tenant_id, store_id, name, kind, call_letter, token_hash, registered_at) values
              ('{team.PosId}', '{team.TenantId}', '{team.TenantId}', '{team.PosName}', 'pos', 'A', sha256('{team.Pos}'), now()),
              (default, '{team.TenantId}', '{team.TenantId}', 'Pha chế', 'kds', null, sha256('{team.Kds}'), now());
            insert into staff (id, tenant_id, name, role, pin_hash) values
              ('{team.Mai}', '{team.TenantId}', 'Mai', 'staff', '{PinHash}'),
              ('{team.Owner}', '{team.TenantId}', 'Chủ', 'owner', '{PinHash}');
            """);
        return team;
    }

    public static Task<HttpResponseMessage> LoginAsync(HttpClient client, Guid staffId, string pin) =>
        client.PostAsJsonAsync("/api/session/pin", new { staffId, pin }, Ct);

    public static async Task<string?> CodeAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("code").GetString();
}
