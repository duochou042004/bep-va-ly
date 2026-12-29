using System.Text.Json;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Identity;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Data;

public interface ITenantOwned
{
    Guid TenantId { get; }
}

public class AppDbContext(DbContextOptions<AppDbContext> options, CurrentDevice current) : DbContext(options)
{
    public DbSet<Device> Devices => Set<Device>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<ModifierGroup> ModifierGroups => Set<ModifierGroup>();

    // Chưa biết thiết bị thì là Guid.Empty, không khớp quán nào
    private Guid TenantId => current.TenantId;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        Map<Device>(modelBuilder, "devices");
        Map<Category>(modelBuilder, "categories");
        Map<Product>(modelBuilder, "products");
        Map<Variant>(modelBuilder, "variants");
        Map<ModifierGroup>(modelBuilder, "modifier_groups");
        Map<Modifier>(modelBuilder, "modifiers");
        Map<ProductModifierGroup>(modelBuilder, "product_modifier_groups");

        modelBuilder.Entity<ModifierGroup>().HasMany(g => g.Modifiers).WithOne().HasForeignKey(m => m.GroupId);
        modelBuilder.Entity<ProductModifierGroup>().HasKey(l => new { l.ProductId, l.GroupId });
        modelBuilder.Entity<ProductModifierGroup>().HasOne(l => l.Group).WithMany().HasForeignKey(l => l.GroupId);

        foreach (var property in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetProperties()))
            property.SetColumnName(JsonNamingPolicy.SnakeCaseLower.ConvertName(property.Name));
    }

    // Bộ lọc theo tenant (CH-1). Schema do migration SQL quản lý, EF không sinh (QD-41)
    private void Map<T>(ModelBuilder modelBuilder, string table) where T : class, ITenantOwned =>
        modelBuilder.Entity<T>()
            .ToTable(table, t => t.ExcludeFromMigrations())
            .HasQueryFilter(e => e.TenantId == TenantId);
}
