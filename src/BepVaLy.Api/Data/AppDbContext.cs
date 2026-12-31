using System.Text.Json;
using BepVaLy.Api.Catalog;
using BepVaLy.Api.Identity;
using BepVaLy.Api.Orders;
using BepVaLy.Api.Payments;
using BepVaLy.Api.Shifts;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Data;

public interface ITenantOwned
{
    Guid TenantId { get; }
}

public interface IStoreOwned : ITenantOwned
{
    Guid StoreId { get; }
}

public class AppDbContext(DbContextOptions<AppDbContext> options, CurrentDevice current) : DbContext(options), IDataProtectionKeyContext
{
    public DbSet<Device> Devices => Set<Device>();
    public DbSet<Staff> Staff => Set<Staff>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<ModifierGroup> ModifierGroups => Set<ModifierGroup>();
    public DbSet<Modifier> Modifiers => Set<Modifier>();
    public DbSet<Shift> Shifts => Set<Shift>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    private Guid TenantId => current.TenantId;
    private Guid StoreId => current.StoreId;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        Map<Device>(modelBuilder, "devices");
        Map<Store>(modelBuilder, "stores");
        Map<Staff>(modelBuilder, "staff");
        Map<Category>(modelBuilder, "categories");
        Map<Product>(modelBuilder, "products");
        Map<Variant>(modelBuilder, "variants");
        Map<ModifierGroup>(modelBuilder, "modifier_groups");
        Map<Modifier>(modelBuilder, "modifiers");
        Map<ProductModifierGroup>(modelBuilder, "product_modifier_groups");
        MapStoreOwned<Shift>(modelBuilder, "shifts");
        MapStoreOwned<Order>(modelBuilder, "orders");
        MapStoreOwned<OrderItem>(modelBuilder, "order_items");
        MapStoreOwned<OrderItemModifier>(modelBuilder, "order_item_modifiers");
        MapStoreOwned<Payment>(modelBuilder, "payments");

        modelBuilder.Entity<DataProtectionKey>().ToTable("data_protection_keys", t => t.ExcludeFromMigrations());

        modelBuilder.Entity<ModifierGroup>().HasMany(g => g.Modifiers).WithOne().HasForeignKey(m => m.GroupId);
        modelBuilder.Entity<ProductModifierGroup>().HasKey(l => new { l.ProductId, l.GroupId });
        modelBuilder.Entity<ProductModifierGroup>().HasOne(l => l.Group).WithMany().HasForeignKey(l => l.GroupId);
        modelBuilder.Entity<Payment>().HasOne<Order>().WithOne().HasForeignKey<Payment>(p => p.OrderId);

        // Cột database tự tính
        modelBuilder.Entity<Order>().Property(o => o.Total).ValueGeneratedOnAddOrUpdate();
        modelBuilder.Entity<Payment>().Property(p => p.ChangeDue).ValueGeneratedOnAddOrUpdate();

        foreach (var property in modelBuilder.Model.GetEntityTypes().SelectMany(e => e.GetProperties()))
            property.SetColumnName(JsonNamingPolicy.SnakeCaseLower.ConvertName(property.Name));
    }

    // Bộ lọc theo tenant và quán (CH-1). Schema do migration SQL quản lý, EF không sinh (QD-41)
    private void Map<T>(ModelBuilder modelBuilder, string table) where T : class, ITenantOwned =>
        modelBuilder.Entity<T>()
            .ToTable(table, t => t.ExcludeFromMigrations())
            .HasQueryFilter(e => e.TenantId == TenantId);

    private void MapStoreOwned<T>(ModelBuilder modelBuilder, string table) where T : class, IStoreOwned =>
        modelBuilder.Entity<T>()
            .ToTable(table, t => t.ExcludeFromMigrations())
            .HasQueryFilter(e => e.TenantId == TenantId && e.StoreId == StoreId);
}
