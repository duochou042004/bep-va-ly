using System.Reflection;
using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace BepVaLy.Api.Tests;

public class DatabaseTests(ApiFixture api)
{
    private const string CountRows = """
        select string_agg(relname || '=' ||
          (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I', relname), false, true, '')))[1], ' '
          order by relname)
        from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
        """;

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    // CH-1: thực thể mới quên bộ lọc thì hỏng ở đây
    [Fact]
    public void EveryTenantEntityHasQueryFilter()
    {
        using var scope = api.Services.CreateScope();
        var entities = scope.ServiceProvider.GetRequiredService<AppDbContext>().Model.GetEntityTypes()
            .Where(e => e.FindProperty("TenantId") is not null).ToList();

        Assert.NotEmpty(entities);
        Assert.All(entities, e => Assert.NotEmpty(e.GetDeclaredQueryFilters()));
    }

    // Đọc thật từng bảng: bắt tên cột sai, và bộ lọc có mà lọc sai
    [Fact]
    public async Task EveryEntityReadsOnlyRowsOfCurrentTenantAndStore()
    {
        using var scope = api.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<CurrentDevice>().Device = TenantB.Device;
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var read = GetType().GetMethod(nameof(ReadAsync), BindingFlags.NonPublic | BindingFlags.Static)!;

        foreach (var entity in db.Model.GetEntityTypes().Where(e => e.ClrType != typeof(DataProtectionKey)))
        {
            var rows = await (Task<List<ITenantOwned>>)read.MakeGenericMethod(entity.ClrType).Invoke(null, [db])!;
            Assert.NotEmpty(rows);
            Assert.All(rows, row => Assert.Equal(TenantB.Id, row.TenantId));
            Assert.All(rows.OfType<IStoreOwned>(), row => Assert.Equal(TenantB.StoreId, row.StoreId));
        }
    }

    private static async Task<List<ITenantOwned>> ReadAsync<T>(AppDbContext db) where T : class, ITenantOwned =>
        [.. await db.Set<T>().AsNoTracking().ToListAsync(Ct)];

    // HT-3, và lịch sử migration chỉ tài khoản quản trị được ghi
    [Theory]
    [InlineData("delete from orders")]
    [InlineData("""insert into "__EFMigrationsHistory" values ('x', 'x')""")]
    public async Task ApiConnectionIsDenied(string sql)
    {
        using var scope = api.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var error = await Assert.ThrowsAsync<PostgresException>(
            () => db.Database.ExecuteSqlRawAsync(sql, Ct));

        Assert.Equal(PostgresErrorCodes.InsufficientPrivilege, error.SqlState);
    }

    [Fact]
    public async Task MigrateAndSeedTwiceChangeNothing()
    {
        // Database riêng, vì test khác đang ghi vào database chung
        var database = ApiFixture.NewDatabase();
        try
        {
            Assert.Equal(0, await ApiFixture.RunApiAsync("migrate", database));
            Assert.Equal(0, await ApiFixture.RunApiAsync("seed", database));
            var before = await ApiFixture.ExecuteAsync(database, CountRows);

            Assert.Equal(0, await ApiFixture.RunApiAsync("migrate", database));
            Assert.Equal(0, await ApiFixture.RunApiAsync("seed", database));

            Assert.Contains("products=20", Assert.IsType<string>(before));
            Assert.Equal(before, await ApiFixture.ExecuteAsync(database, CountRows));
        }
        finally
        {
            await ApiFixture.DropAsync(database);
        }
    }

    [Fact]
    public async Task SeedRefusesToRunInProduction()
    {
        var database = ApiFixture.NewDatabase();
        try
        {
            Assert.Equal(0, await ApiFixture.RunApiAsync("migrate", database, "Production"));
            Assert.NotEqual(0, await ApiFixture.RunApiAsync("seed", database, "Production"));
            Assert.Equal(0L, await ApiFixture.ExecuteAsync(database, "select count(*) from tenants"));
        }
        finally
        {
            await ApiFixture.DropAsync(database);
        }
    }
}
