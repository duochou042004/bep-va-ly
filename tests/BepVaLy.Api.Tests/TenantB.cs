namespace BepVaLy.Api.Tests;

// Quán thứ hai, chỉ có trong test (CH-1). Menu có đủ thứ đã ẩn, và "position" ngược với thứ tự tên
public static class TenantB
{
    public static readonly Guid Id = Guid.Parse("0198b000-0000-7000-8000-000000000001");

    public const string Sql = """
        create function pg_temp.id(n integer) returns uuid language sql immutable
          as $$ select ('0198b000-0000-7000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
        insert into tenants (id, name) values (pg_temp.id(1), 'Quán B');
        insert into stores (id, tenant_id, name) values (pg_temp.id(2), pg_temp.id(1), 'Quán B');
        insert into devices (id, tenant_id, store_id, name, kind, call_letter, token_hash, registered_at, revoked_at) values
          (pg_temp.id(3), pg_temp.id(1), pg_temp.id(2), 'Quầy B', 'pos', 'A', sha256('test-b'), now(), null),
          (pg_temp.id(4), pg_temp.id(1), pg_temp.id(2), 'Máy cũ', 'pos', 'B', sha256('test-revoked'), now(), now());
        insert into categories (id, tenant_id, name, position, is_active) values
          (pg_temp.id(10), pg_temp.id(1), 'B: danh mục A', 2, true),
          (pg_temp.id(11), pg_temp.id(1), 'B: danh mục Z', 1, true),
          (pg_temp.id(12), pg_temp.id(1), 'B: danh mục ẩn', 0, false),
          (pg_temp.id(13), pg_temp.id(1), 'B: danh mục rỗng', 0, true);
        insert into products (id, tenant_id, category_id, name, status, position) values
          (pg_temp.id(20), pg_temp.id(1), pg_temp.id(10), 'B: món A', 'active', 2),
          (pg_temp.id(21), pg_temp.id(1), pg_temp.id(10), 'B: món Z', 'active', 1),
          (pg_temp.id(22), pg_temp.id(1), pg_temp.id(11), 'B: món khác', 'active', 1),
          (pg_temp.id(23), pg_temp.id(1), pg_temp.id(10), 'B: món không còn size', 'active', 0),
          (pg_temp.id(24), pg_temp.id(1), pg_temp.id(12), 'B: món trong danh mục ẩn', 'active', 0),
          (pg_temp.id(25), pg_temp.id(1), pg_temp.id(13), 'B: món ẩn', 'hidden', 0);
        insert into variants (id, tenant_id, product_id, name, price, is_active, position) values
          (pg_temp.id(30), pg_temp.id(1), pg_temp.id(20), 'A', 1000, true, 2),
          (pg_temp.id(31), pg_temp.id(1), pg_temp.id(20), 'Z', 2000, true, 1),
          (pg_temp.id(32), pg_temp.id(1), pg_temp.id(20), 'ẩn', 3000, false, 0),
          (pg_temp.id(33), pg_temp.id(1), pg_temp.id(21), '', 1000, true, 0),
          (pg_temp.id(34), pg_temp.id(1), pg_temp.id(22), '', 1000, true, 0),
          (pg_temp.id(35), pg_temp.id(1), pg_temp.id(23), 'ẩn', 1000, false, 0),
          (pg_temp.id(36), pg_temp.id(1), pg_temp.id(24), '', 1000, true, 0),
          (pg_temp.id(37), pg_temp.id(1), pg_temp.id(25), '', 1000, true, 0);
        insert into modifier_groups (id, tenant_id, name, is_active) values
          (pg_temp.id(40), pg_temp.id(1), 'B: nhóm A', true),
          (pg_temp.id(41), pg_temp.id(1), 'B: nhóm Z', true),
          (pg_temp.id(42), pg_temp.id(1), 'B: nhóm ẩn', false);
        insert into modifiers (id, tenant_id, group_id, name, is_active, position) values
          (pg_temp.id(50), pg_temp.id(1), pg_temp.id(40), 'A', true, 2),
          (pg_temp.id(51), pg_temp.id(1), pg_temp.id(40), 'Z', true, 1),
          (pg_temp.id(52), pg_temp.id(1), pg_temp.id(40), 'ẩn', false, 0);
        insert into product_modifier_groups (tenant_id, product_id, group_id, position) values
          (pg_temp.id(1), pg_temp.id(20), pg_temp.id(40), 2),
          (pg_temp.id(1), pg_temp.id(20), pg_temp.id(41), 1),
          (pg_temp.id(1), pg_temp.id(20), pg_temp.id(42), 0);
        """;
}
