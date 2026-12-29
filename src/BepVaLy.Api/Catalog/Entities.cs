using BepVaLy.Api.Data;

namespace BepVaLy.Api.Catalog;

public class Category : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public required string Name { get; init; }
    public int Position { get; init; }
    public bool IsActive { get; init; }
    public List<Product> Products { get; } = [];
}

public class Product : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid CategoryId { get; init; }
    public required string Name { get; init; }
    public required string Status { get; init; }
    public int Position { get; init; }
    public List<Variant> Variants { get; } = [];
    public List<ProductModifierGroup> ModifierGroups { get; } = [];
}

public class Variant : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid ProductId { get; init; }
    public required string Name { get; init; }
    public long Price { get; init; }
    public bool IsDefault { get; init; }
    public bool IsActive { get; init; }
    public int Position { get; init; }
}

public class ModifierGroup : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public required string Name { get; init; }
    public short MinSelect { get; init; }
    public short MaxSelect { get; init; }
    public bool IsActive { get; init; }
    public List<Modifier> Modifiers { get; } = [];
}

public class Modifier : ITenantOwned
{
    public Guid Id { get; init; }
    public Guid TenantId { get; init; }
    public Guid GroupId { get; init; }
    public required string Name { get; init; }
    public long PriceDelta { get; init; }
    public bool IsDefault { get; init; }
    public bool IsActive { get; init; }
    public int Position { get; init; }
}

public class ProductModifierGroup : ITenantOwned
{
    public Guid TenantId { get; init; }
    public Guid ProductId { get; init; }
    public Guid GroupId { get; init; }
    public int Position { get; init; }
    public required ModifierGroup Group { get; init; }
}
