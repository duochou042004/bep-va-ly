-- "Bộ nền" trong docs/du-lieu-api.md. Chỉ cho máy dev và test. Chạy lại không đổi gì.
begin;

-- Id cố định: 1-10 quán, người và máy, 1xx size, 2xx tùy chọn, 3xx danh mục, 4xx món, 5xx nhóm tùy chọn
create function pg_temp.id(n integer) returns uuid language sql immutable
  as $$ select ('0198c000-0000-7000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

insert into tenants (id, name) values (pg_temp.id(3), 'Bếp & Ly') on conflict do nothing;

insert into stores (id, tenant_id, name, bank_bin, bank_account_number, bank_account_name)
values (pg_temp.id(4), pg_temp.id(3), 'Bếp & Ly', '000000', '0000000000', 'TAI KHOAN GIA')
on conflict do nothing;

insert into staff (id, tenant_id, name, role, pin_hash) values                 -- PIN mẫu ở README.md
  (pg_temp.id(1), pg_temp.id(3), 'Chủ', 'owner', 'AQAAAAIAAYagAAAAEBLbNACBxt6afv6u5DINcErln05oog53Igyle+jXZczoLfHJg5s/Jl+aVmJ7eHnmWQ=='),
  (pg_temp.id(2), pg_temp.id(3), 'Lan', 'staff', 'AQAAAAIAAYagAAAAEB1rn10ucVJLAgbytELdGwsju9IEKD1TQuj0VWqi+TQyP8LyrTgqtCb9GDR9GPQVFg==')
on conflict (id) do update set pin_hash = excluded.pin_hash where staff.pin_hash = '!'; -- database dev nạp trước T-006

insert into devices (id, tenant_id, store_id, name, kind, call_letter, token_hash, registered_at)
select pg_temp.id(n), pg_temp.id(3), pg_temp.id(4), name, kind, call_letter, sha256(convert_to(token, 'UTF8')), now()
from (values
  (5, 'Quầy A', 'pos', 'A', 'dev-pos-a'),
  (6, 'Quầy B', 'pos', 'B', 'dev-pos-b'),
  (7, 'Pha chế', 'kds', null, 'dev-kds'),
  (8, 'Gọi số', 'display', null, 'dev-display')
) d (n, name, kind, call_letter, token)
on conflict do nothing;
-- Chưa ghép, để thử ghép máy
insert into devices (id, tenant_id, store_id, name, kind)
values (pg_temp.id(10), pg_temp.id(3), pg_temp.id(4), 'Pha chế 2', 'kds')
on conflict do nothing;

insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id)
values (pg_temp.id(9), pg_temp.id(3), pg_temp.id(4), 500000, pg_temp.id(2), pg_temp.id(5))
on conflict do nothing;

insert into modifier_groups (id, tenant_id, name, min_select, max_select) values
  (pg_temp.id(501), pg_temp.id(3), 'Đường', 1, 1),
  (pg_temp.id(502), pg_temp.id(3), 'Đá', 1, 1),
  (pg_temp.id(503), pg_temp.id(3), 'Sữa', 1, 1),
  (pg_temp.id(504), pg_temp.id(3), 'Topping', 0, 3),
  (pg_temp.id(505), pg_temp.id(3), 'Làm nóng', 1, 1)
on conflict do nothing;

insert into modifiers (id, tenant_id, group_id, name, price_delta, is_default, position)
select pg_temp.id(n), pg_temp.id(3), pg_temp.id(group_n), name, price_delta, is_default, n
from (values
  (201, 501, 'Ít đường', 0, false),
  (202, 501, 'Vừa đường', 0, true),
  (203, 501, 'Nhiều đường', 0, false),
  (204, 502, 'Không đá', 0, false),
  (205, 502, 'Ít đá', 0, false),
  (206, 502, 'Vừa đá', 0, true),
  (207, 503, 'Sữa đặc', 0, true),
  (208, 503, 'Sữa tươi', 0, false),
  (209, 503, 'Sữa yến mạch', 8000, false),
  (210, 504, 'Trân châu', 5000, false),
  (211, 504, 'Thạch cà phê', 5000, false),
  (212, 504, 'Kem muối', 10000, false),
  (213, 505, 'Làm nóng', 0, false),
  (214, 505, 'Không làm nóng', 0, false)
) m (n, group_n, name, price_delta, is_default)
on conflict do nothing;

insert into categories (id, tenant_id, name, position) values
  (pg_temp.id(301), pg_temp.id(3), 'Cà phê', 1),
  (pg_temp.id(302), pg_temp.id(3), 'Trà', 2),
  (pg_temp.id(303), pg_temp.id(3), 'Đá xay', 3),
  (pg_temp.id(304), pg_temp.id(3), 'Bánh', 4)
on conflict do nothing;

create temp table sample (n, category_n, name, status, price, price_l, group_ns) on commit drop as values
  (1, 301, 'Cà phê sữa đá', 'active', 29000, 35000, array[501, 502]),
  (2, 301, 'Cà phê đen', 'active', 25000, 30000, array[501, 502]),
  (3, 301, 'Bạc xỉu', 'active', 32000, 38000, array[501, 502, 503]),
  (4, 301, 'Cà phê muối', 'active', 35000, null, array[501, 502]),
  (5, 301, 'Americano', 'active', 35000, 42000, array[501, 502]),
  (6, 301, 'Latte', 'active', 45000, 52000, array[501, 502, 503]),
  (7, 301, 'Cold brew', 'hidden', 45000, null, array[501, 502]),
  (8, 302, 'Trà đào', 'active', 39000, 45000, array[501, 502, 504]),
  (9, 302, 'Trà vải', 'sold_out', 39000, 45000, array[501, 502, 504]),
  (10, 302, 'Trà sen vàng', 'active', 42000, 49000, array[501, 502, 504]),
  (11, 302, 'Trà tắc', 'active', 25000, 30000, array[501, 502, 504]),
  (12, 302, 'Trà sữa truyền thống', 'active', 35000, 42000, array[501, 502, 504]),
  (13, 302, 'Trà sữa ô long nướng kem trứng muối, trân châu đường đen nhỏ', 'active', 55000, null, array[501, 502, 504]),
  (14, 303, 'Matcha đá xay', 'active', 55000, null, array[501, 504]),
  (15, 303, 'Socola đá xay', 'active', 55000, null, array[501, 504]),
  (16, 303, 'Cà phê đá xay', 'active', 52000, null, array[501, 504]),
  (17, 304, 'Croissant bơ', 'active', 32000, null, array[505]),
  (18, 304, 'Bánh mì que', 'active', 15000, null, array[505]),
  (19, 304, 'Tiramisu', 'active', 45000, null, array[]::integer[]),
  (20, 304, 'Bánh chuối', 'active', 28000, null, array[]::integer[]);

insert into products (id, tenant_id, category_id, name, status, position)
select pg_temp.id(400 + n), pg_temp.id(3), pg_temp.id(category_n), name, status, n from sample
on conflict do nothing;

insert into variants (id, tenant_id, product_id, name, price, is_default, position)
select pg_temp.id(99 + 2 * n), pg_temp.id(3), pg_temp.id(400 + n),
       case when price_l is null then '' else 'M' end, price, true, 1 from sample
union all
select pg_temp.id(100 + 2 * n), pg_temp.id(3), pg_temp.id(400 + n), 'L', price_l, false, 2 from sample
where price_l is not null
on conflict do nothing;

insert into product_modifier_groups (tenant_id, product_id, group_id, position)
select pg_temp.id(3), pg_temp.id(400 + n), pg_temp.id(g.group_n), g.position
from sample, unnest(group_ns) with ordinality g (group_n, position)
on conflict do nothing;

commit;
