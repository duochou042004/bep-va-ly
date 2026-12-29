using BepVaLy.Api.Data;
using BepVaLy.Api.Identity;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Catalog;

public record Menu(IReadOnlyList<MenuCategory> Categories, IReadOnlyList<MenuModifierGroup> ModifierGroups);
public record MenuCategory(Guid Id, string Name, IReadOnlyList<MenuProduct> Products);
public record MenuProduct(
    Guid Id, string Name, bool SoldOut, IReadOnlyList<MenuVariant> Variants, IReadOnlyList<Guid> ModifierGroupIds);
public record MenuVariant(Guid Id, string Name, long Price, bool IsDefault);
public record MenuModifierGroup(
    Guid Id, string Name, int MinSelect, int MaxSelect, IReadOnlyList<MenuModifier> Modifiers);
public record MenuModifier(Guid Id, string Name, long PriceDelta, bool IsDefault);

public static class MenuEndpoints
{
    public static void MapMenu(this WebApplication app) =>
        app.MapGet("/api/menu", (AppDbContext db, CancellationToken ct) => ReadAsync(db, ct)).RequireDevice();

    // Bỏ mọi thứ đã ẩn, món không còn size nào, và danh mục không còn món nào
    private static async Task<Menu> ReadAsync(AppDbContext db, CancellationToken ct)
    {
        var categories = await db.Categories
            .Where(c => c.IsActive && c.Products.Any(p => p.Status != "hidden" && p.Variants.Any(v => v.IsActive)))
            .OrderBy(c => c.Position).ThenBy(c => c.Name)
            .Select(c => new MenuCategory(c.Id, c.Name, c.Products
                .Where(p => p.Status != "hidden" && p.Variants.Any(v => v.IsActive))
                .OrderBy(p => p.Position).ThenBy(p => p.Name)
                .Select(p => new MenuProduct(p.Id, p.Name, p.Status == "sold_out",
                    p.Variants.Where(v => v.IsActive)
                        .OrderBy(v => v.Position).ThenBy(v => v.Name)
                        .Select(v => new MenuVariant(v.Id, v.Name, v.Price, v.IsDefault)).ToList(),
                    p.ModifierGroups.Where(l => l.Group.IsActive)
                        .OrderBy(l => l.Position).ThenBy(l => l.Group.Name)
                        .Select(l => l.GroupId).ToList()))
                .ToList()))
            .ToListAsync(ct);
        var groups = await db.ModifierGroups
            .Where(g => g.IsActive)
            .OrderBy(g => g.Name)
            .Select(g => new MenuModifierGroup(g.Id, g.Name, g.MinSelect, g.MaxSelect, g.Modifiers
                .Where(m => m.IsActive)
                .OrderBy(m => m.Position).ThenBy(m => m.Name)
                .Select(m => new MenuModifier(m.Id, m.Name, m.PriceDelta, m.IsDefault)).ToList()))
            .ToListAsync(ct);
        return new(categories, groups);
    }
}
