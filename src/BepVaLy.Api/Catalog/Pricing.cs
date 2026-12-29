using System.ComponentModel.DataAnnotations;
using BepVaLy.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BepVaLy.Api.Catalog;

// Dòng trong giỏ POS gửi lên. Đổi tên hay thứ tự trường là đổi content_hash của đơn đã lưu
public record CartItem(
    Guid VariantId, string ProductName, string VariantName, long BasePrice,
    [Range(1, short.MaxValue)] int Quantity,
    // PostgreSQL không lưu được ký tự NUL
    [StringLength(200), RegularExpression(@"[^\0]*")] string Note,
    IReadOnlyList<CartModifier> Modifiers);
public record CartModifier(Guid ModifierId, string GroupName, string Name, long PriceDelta, bool IsDefault);

public record PricedItem(
    Guid ProductId, Guid VariantId, string ProductName, string VariantName, long BasePrice, long UnitPrice,
    IReadOnlyList<PricedModifier> Modifiers);
public record PricedModifier(Guid ModifierId, string GroupName, string Name, long PriceDelta, bool IsDefault);

// Dòng có vấn đề, kèm giá đúng theo menu. Index là vị trí trong "items" của yêu cầu, từ 0
public record CartProblem(
    int Index, Guid VariantId, string ProductName, string VariantName, long BasePrice,
    IReadOnlyList<CartProblemModifier> Modifiers);
public record CartProblemModifier(Guid ModifierId, long PriceDelta);

public static class Pricing
{
    // Tính giá và kiểm giỏ theo menu hiện tại, kiểu "kiểm chặt"
    public static async Task<(IReadOnlyList<PricedItem> Items, IResult? Error)> PriceAsync(
        AppDbContext db, IReadOnlyList<CartItem> cart, long total, CancellationToken ct)
    {
        var variantIds = cart.Select(i => i.VariantId).Distinct().ToList();
        var menu = await (
            from c in db.Categories
            from p in c.Products
            from v in p.Variants
            where variantIds.Contains(v.Id)
            select new
            {
                v.Id,
                v.ProductId,
                v.Name,
                v.Price,
                ProductName = p.Name,
                OnSale = c.IsActive && p.Status == "active" && v.IsActive,
                Groups = p.ModifierGroups.Where(l => l.Group.IsActive).Select(l => new
                {
                    l.Group.MinSelect,
                    l.Group.MaxSelect,
                    Modifiers = l.Group.Modifiers.Where(m => m.IsActive)
                        .Select(m => new PricedModifier(m.Id, l.Group.Name, m.Name, m.PriceDelta, m.IsDefault)).ToList(),
                }).ToList(),
            }).ToDictionaryAsync(v => v.Id, ct);

        // Chỉ hỏi thêm khi có tùy chọn lạ: của quán khác thì 404, đã ẩn hay không thuộc món thì ITEM_OPTIONS_INVALID
        var unknown = cart.SelectMany(i => i.Modifiers).Select(m => m.ModifierId)
            .Except(menu.Values.SelectMany(v => v.Groups).SelectMany(g => g.Modifiers).Select(m => m.ModifierId)).ToList();
        if (menu.Count < variantIds.Count
            || (unknown.Count > 0 && await db.Modifiers.CountAsync(m => unknown.Contains(m.Id), ct) < unknown.Count))
            return ([], ApiError.Problem(StatusCodes.Status404NotFound, "NOT_FOUND"));

        List<PricedItem> items = [];
        List<CartProblem> soldOut = [], badOptions = [], priceChanged = [];
        foreach (var (index, line) in cart.Index())
        {
            var variant = menu[line.VariantId];
            var selected = line.Modifiers.Select(m => m.ModifierId).ToHashSet();
            var modifiers = variant.Groups.SelectMany(g => g.Modifiers).Where(m => selected.Contains(m.ModifierId)).ToList();
            items.Add(new(variant.ProductId, variant.Id, variant.ProductName, variant.Name, variant.Price,
                variant.Price + modifiers.Sum(m => m.PriceDelta), modifiers));

            var problem = new CartProblem(index, variant.Id, variant.ProductName, variant.Name, variant.Price,
                [.. modifiers.Select(m => new CartProblemModifier(m.ModifierId, m.PriceDelta))]);
            if (!variant.OnSale)
                soldOut.Add(problem);
            // Khác số lượng nghĩa là chọn lặp, hoặc có tùy chọn không dùng được cho món
            if (modifiers.Count != line.Modifiers.Count || variant.Groups.Any(g =>
            {
                var count = g.Modifiers.Count(m => selected.Contains(m.ModifierId));
                return count < g.MinSelect || count > g.MaxSelect;
            }))
                badOptions.Add(problem);
            if (variant.Price != line.BasePrice
                || modifiers.Any(m => line.Modifiers.Any(l => l.ModifierId == m.ModifierId && l.PriceDelta != m.PriceDelta)))
                priceChanged.Add(problem);
        }

        var newTotal = items.Zip(cart, (item, line) => item.UnitPrice * line.Quantity).Sum();
        IResult? error = null;
        if (soldOut.Count > 0)
            error = ApiError.Problem(StatusCodes.Status409Conflict, "ITEM_SOLD_OUT", ("items", soldOut));
        else if (badOptions.Count > 0)
            error = ApiError.Problem(StatusCodes.Status409Conflict, "ITEM_OPTIONS_INVALID", ("items", badOptions));
        else if (priceChanged.Count > 0 || newTotal != total)
            error = ApiError.Problem(StatusCodes.Status409Conflict, "PRICE_CHANGED", ("items", priceChanged), ("total", newTotal));
        return (items, error);
    }
}
