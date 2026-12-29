using System.Net.Http.Json;
using BepVaLy.Api.Catalog;
using Xunit;

namespace BepVaLy.Api.Tests;

public class MenuTests(ApiFixture api)
{
    private async Task<Menu> GetMenuAsync(string device) =>
        (await api.CreateDeviceClient(device).GetFromJsonAsync<Menu>(
            "/api/menu", TestContext.Current.CancellationToken))!;

    [Fact]
    public async Task GroupsKeepTheirSelectionRules()
    {
        var menu = await GetMenuAsync("dev-pos-a");

        Assert.Equal(
            [("Đá", 1, 1), ("Đường", 1, 1), ("Làm nóng", 1, 1), ("Sữa", 1, 1), ("Topping", 0, 3)],
            menu.ModifierGroups.Select(g => (g.Name, g.MinSelect, g.MaxSelect)).OrderBy(g => g.Name, StringComparer.Create(new("vi-VN"), false)));
        var heating = menu.ModifierGroups.Single(g => g.Name == "Làm nóng");
        Assert.Equal(["Làm nóng", "Không làm nóng"], heating.Modifiers.Select(m => m.Name));
        Assert.DoesNotContain(heating.Modifiers, m => m.IsDefault);
        var croissant = menu.Categories.SelectMany(c => c.Products).Single(p => p.Name == "Croissant bơ");
        Assert.Equal([heating.Id], croissant.ModifierGroupIds);
    }

    [Fact]
    public async Task SampleMenuShowsSoldOutButNotHidden()
    {
        var menu = await GetMenuAsync("dev-pos-a");
        var products = menu.Categories.SelectMany(c => c.Products).ToList();

        Assert.Equal(["Cà phê", "Trà", "Đá xay", "Bánh"], menu.Categories.Select(c => c.Name));
        Assert.Equal(19, products.Count);
        Assert.Equal("Trà vải", Assert.Single(products, p => p.SoldOut).Name);
        Assert.DoesNotContain(products, p => p.Name == "Cold brew");
        Assert.Contains(products, p => p.Name.Length == 60);
        var coffee = products[0];
        Assert.Equal("Cà phê sữa đá", coffee.Name);
        Assert.Equal([("M", 29000, true), ("L", 35000, false)], coffee.Variants.Select(v => (v.Name, v.Price, v.IsDefault)));
        Assert.All(products, p => Assert.Single(p.Variants, v => v.IsDefault));
    }

    // CH-1, và mọi thứ đã ẩn đều bị bỏ, theo đúng "position"
    [Fact]
    public async Task OtherTenantSeesOnlyItsOwnVisibleMenu()
    {
        var menu = await GetMenuAsync("test-b");

        Assert.Equal(["B: danh mục Z", "B: danh mục A"], menu.Categories.Select(c => c.Name));
        Assert.Equal(["B: món khác", "B: món Z", "B: món A"], menu.Categories.SelectMany(c => c.Products).Select(p => p.Name));
        var product = menu.Categories[1].Products[1];
        Assert.Equal(["Z", "A"], product.Variants.Select(v => v.Name));
        Assert.Equal(["B: nhóm A", "B: nhóm Z"], menu.ModifierGroups.Select(g => g.Name));
        Assert.Equal([menu.ModifierGroups[1].Id, menu.ModifierGroups[0].Id], product.ModifierGroupIds);
        Assert.Equal(["Z", "A"], menu.ModifierGroups[0].Modifiers.Select(m => m.Name));
    }
}
