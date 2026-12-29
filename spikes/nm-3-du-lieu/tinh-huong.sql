-- Thử thiết kế NM-3 trên các bảng của src/BepVaLy.Api/Data/Migrations/0001_schema.sql. Sai ở đâu thì dừng ở đó.
-- Hai hàm sell và refund_order mô phỏng "Server nhận đơn" trong docs/kien-truc.md. Dùng một lần, không chép sang sản phẩm.
\set ON_ERROR_STOP on

create function u(n int) returns uuid language sql immutable as
  $$ select ('00000000-0000-7000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- Mỗi biểu thức chạy thành một câu riêng, vì câu lệnh không thấy thay đổi do hàm trong chính nó gây ra
create procedure check_true(name text, variadic exprs text[]) language plpgsql as $$
declare e text; ok boolean;
begin
  foreach e in array exprs loop
    execute 'select ' || e into ok;
    if ok is not true then raise exception 'HỎNG: % (%)', name, e; end if;
  end loop;
  raise notice 'đạt: %', name;
end $$;

create procedure check_fails(name text, stmt text, expected text) language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm not like '%' || expected || '%' then
      raise exception 'HỎNG: % (lỗi khác mong đợi: %)', name, sqlerrm;
    end if;
    raise notice 'đạt: %', name;
    return;
  end;
  raise exception 'HỎNG: % (không bị chặn)', name;
end $$;

-- Hai tenant, mỗi bên một quán, một máy, một người, một món
insert into tenants (id, name) values (u(1), 'A'), (u(2), 'B');
insert into stores (id, tenant_id, name) values (u(11), u(1), 'Quán A'), (u(12), u(2), 'Quán B');
insert into devices (id, tenant_id, store_id, name, kind, call_letter) values
  (u(21), u(1), u(11), 'POS A', 'pos', 'A'), (u(22), u(2), u(12), 'POS B', 'pos', 'A');
insert into staff (id, tenant_id, name, role, pin_hash) values
  (u(31), u(1), 'Lan', 'staff', '-'), (u(32), u(2), 'Bình', 'staff', '-');
insert into categories (id, tenant_id, name) values (u(41), u(1), 'Cà phê'), (u(42), u(2), 'Trà');
insert into products (id, tenant_id, category_id, name) values
  (u(51), u(1), u(41), 'Cà phê sữa đá'), (u(52), u(2), u(42), 'Trà đào');
insert into variants (id, tenant_id, product_id, price, is_default) values
  (u(61), u(1), u(51), 29000, true), (u(62), u(2), u(52), 39000, true);
insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id, opened_at)
  values (u(71), u(1), u(11), 500000, u(31), u(21), now() - interval '1 day');

-- paid_already = VietQR hoặc soldOffline
create function sell(oid uuid, num text, price bigint, method text, shift uuid,
                     paid_already boolean default false, ticket boolean default false) returns text
language plpgsql as $$
declare
  o orders; h bytea := sha256(convert_to(num || price || method, 'UTF8')); flags text[] := '{}'; hit text;
  menu_price bigint; menu_status text; d date := ((now() at time zone 'Asia/Ho_Chi_Minh') - interval '4 hours')::date;
begin
  select * into o from orders where id = oid;
  if found then
    if o.content_hash <> h then return 'ORDER_CONFLICT'; end if;
    if ticket then
      select * into o from orders where id = oid for update;
      update orders set offline_ticket_at = coalesce(offline_ticket_at, now()),
        status = case when status = 'in_progress' then 'completed' else status end,
        completed_at = case when status = 'in_progress' then now() else completed_at end
      where id = oid;
    end if;
    return 'EXISTING';
  end if;
  begin
    update shifts set version = version + 1 where id = shift and closed_at is null;
    if not found then
      if not paid_already then return 'SHIFT_CLOSED'; end if;
      flags := flags || 'shift_closed'::text;
    end if;
    select v.price, p.status into menu_price, menu_status
      from variants v join products p on p.id = v.product_id where v.id = u(61);
    if menu_status <> 'active' then
      if not paid_already then raise exception 'ITEM_SOLD_OUT' using errcode = 'BV001'; end if;
      flags := flags || 'item_unavailable'::text;
    end if;
    if menu_price <> price then
      if not paid_already then raise exception 'PRICE_CHANGED' using errcode = 'BV001'; end if;
      flags := flags || 'price_mismatch'::text;
    end if;
    for i in 1..2 loop
      begin
        insert into orders (id, tenant_id, store_id, device_id, staff_id, call_number, business_date, sold_at,
            status, subtotal, content_hash, sold_offline, offline_ticket_at, completed_at, review_flags)
          values (oid, u(1), u(11), u(21), u(31), num, d, now(),
            case when ticket then 'completed' else 'in_progress' end, price, h, paid_already,
            case when ticket then now() end, case when ticket then now() end, flags);
        exit;
      exception when unique_violation then
        get stacked diagnostics hit = constraint_name;
        if hit = 'orders_pkey' then raise exception 'EXISTING' using errcode = 'BV001'; end if;
        if not paid_already or i = 2 then raise exception 'CALL_NUMBER_TAKEN' using errcode = 'BV001'; end if;
        flags := flags || 'call_number_duplicate'::text;
      end;
    end loop;
    insert into order_items (tenant_id, store_id, order_id, position, product_id, variant_id, product_name,
        variant_name, base_price, unit_price, quantity)
      values (u(1), u(11), oid, 1, u(51), u(61), 'Cà phê sữa đá', '', price, price, 1);
    insert into payments (id, tenant_id, store_id, order_id, shift_id, business_date, method, amount,
        cash_tendered, confirmed_by, paid_at)
      values (uuidv7(), u(1), u(11), oid, shift, d, method, price, case when method = 'cash' then price end, u(31), now());
    return 'CREATED';
  exception when sqlstate 'BV001' then
    if sqlerrm = 'EXISTING' then return sell(oid, num, price, method, shift, paid_already, ticket); end if;
    return sqlerrm;
  end;
end $$;

create function refund_order(oid uuid, how text, why text) returns text language plpgsql as $$
declare o orders; p payments; s uuid;
begin
  select * into o from orders where id = oid for update;
  if o.payment_status = 'refunded' then return 'EXISTING'; end if;
  update shifts set version = version + 1 where store_id = o.store_id and closed_at is null returning id into s;
  if s is null then return 'SHIFT_REQUIRED'; end if;
  select * into p from payments where order_id = oid;
  insert into refunds (id, tenant_id, store_id, payment_id, shift_id, business_date, method, amount, reason, staff_id, device_id)
    values (uuidv7(), o.tenant_id, o.store_id, p.id, s,
      ((now() at time zone 'Asia/Ho_Chi_Minh') - interval '4 hours')::date, how, p.amount, why, u(31), u(21));
  update orders set payment_status = 'refunded',
    status = case when status = 'completed' then status else 'cancelled' end,
    cancelled_at = case when status = 'completed' then null else now() end where id = oid;
  return 'REFUNDED';
end $$;

create function expected_cash(sid uuid) returns bigint language sql as $$
  select opening_cash
    + coalesce((select sum(amount) from payments where shift_id = sid and method = 'cash'), 0)
    - coalesce((select sum(amount) from refunds where shift_id = sid and method = 'cash'), 0)
    + coalesce((select sum(case direction when 'in' then amount else -amount end) from cash_movements where shift_id = sid), 0)
  from shifts where id = sid $$;

create function close_shift(sid uuid, seen int, counted bigint, note text) returns text language plpgsql as $$
declare s shifts;
begin
  select * into s from shifts where id = sid for update;
  if s.closed_at is not null then return 'SHIFT_CLOSED'; end if;
  if s.version <> seen then return 'SHIFT_CHANGED'; end if;
  update shifts set closed_at = now(), closed_by = u(31), closed_device_id = u(21),
    expected_cash = expected_cash(sid), counted_cash = counted, close_note = note where id = sid;
  return 'CLOSED';
end $$;

-- Mọi thứ từ đây chạy bằng tài khoản của ứng dụng
grant usage on schema public to bvl_app;
set role bvl_app;

-- Ngày kinh doanh và số gọi
call check_true('03:59 thuộc ngày trước, 04:00 thuộc ngày mới',
  $q$((timestamptz '2027-01-05 03:59+07' at time zone 'Asia/Ho_Chi_Minh') - interval '4 hours')::date = '2027-01-04' and
  ((timestamptz '2027-01-05 04:00+07' at time zone 'Asia/Ho_Chi_Minh') - interval '4 hours')::date = '2027-01-05'$q$);
call check_fails('Số gọi A00', $$select sell(u(199), 'A00', 29000, 'cash', u(71))$$, 'orders_call_number_check');

-- OF-2b: mất phản hồi, POS đã in phiếu
call check_true('OF-2b đơn mới chưa được pha theo KDS',
  $q$sell(u(101), 'A01', 29000, 'cash', u(71)) = 'CREATED'$q$,
  $q$(select status = 'in_progress' and confirmed_at is null from orders where id = u(101))$q$);
call check_true('OF-2b gửi lại kèm phiếu: một đơn, một khoản tiền, hoàn tất',
  $q$sell(u(101), 'A01', 29000, 'cash', u(71), true, true) = 'EXISTING'$q$);
call check_true('OF-2b rời KDS, chưa từng được pha theo KDS',
  $q$(select status = 'completed' and confirmed_at is null and offline_ticket_at is not null from orders where id = u(101))$q$,
  $q$(select count(*) = 1 from payments where order_id = u(101))$q$);
call check_true('OF-2b yêu cầu đầu tới muộn không đổi gì',
  $q$sell(u(101), 'A01', 29000, 'cash', u(71)) = 'EXISTING'$q$,
  $q$(select status = 'completed' from orders where id = u(101))$q$);
select sell(u(102), 'A02', 29000, 'cash', u(71));
update orders set status = 'ready', ready_at = now(), confirmed_at = now(), confirmed_by = 'kds' where id = u(102);
select sell(u(102), 'A02', 29000, 'cash', u(71), true, true);
call check_true('OF-2b đơn "Sẵn sàng" giữ nguyên trạng thái',
  $q$(select status = 'ready' from orders where id = u(102))$q$);
call check_true('OF-2 đơn mới đã in phiếu vào thẳng hoàn tất',
  $q$sell(u(103), 'A03', 29000, 'cash', u(71), true, true) = 'CREATED'$q$,
  $q$(select status = 'completed' from orders where id = u(103))$q$);

-- BH-7
call check_true('BH-7c cùng mã khác tiền',
  $q$sell(u(101), 'A01', 30000, 'cash', u(71)) = 'ORDER_CONFLICT'$q$);
call check_true('BH-7e online trùng số',
  $q$sell(u(104), 'A01', 29000, 'cash', u(71)) = 'CALL_NUMBER_TAKEN'$q$,
  $q$not exists (select from orders where id = u(104))$q$);
call check_true('BH-7e offline trùng số vẫn nhận',
  $q$sell(u(105), 'A01', 29000, 'cash', u(71), true, true) = 'CREATED'$q$,
  $q$(select review_flags = '{call_number_duplicate}' and call_number = 'A01' from orders where id = u(105))$q$);
call check_true('BH-7e trùng lần nữa vẫn nhận',
  $q$sell(u(106), 'A01', 29000, 'cash', u(71), true, true) = 'CREATED'$q$);

-- BH-8c, BH-8d
reset role; update products set status = 'sold_out' where id = u(51); update variants set price = 31000 where id = u(61); set role bvl_app;
call check_true('BH-8c tiền mặt online bị từ chối, không lưu gì',
  $q$sell(u(107), 'A07', 29000, 'cash', u(71)) = 'ITEM_SOLD_OUT'$q$,
  $q$not exists (select from orders where id = u(107))$q$);
call check_true('BH-8d VietQR vẫn nhận, giữ tiền đã thu, có dấu',
  $q$sell(u(107), 'A07', 29000, 'vietqr', u(71), true) = 'CREATED'$q$,
  $q$(select total = 29000 and status = 'in_progress' and review_flags = '{item_unavailable,price_mismatch}' from orders where id = u(107))$q$);
reset role; update products set status = 'active' where id = u(51); update variants set price = 29000 where id = u(61); set role bvl_app;

-- Hủy và hoàn
call check_true('HT-1a hủy đơn đang làm',
  $q$refund_order(u(107), 'cash', 'Khách đổi ý') = 'REFUNDED'$q$,
  $q$(select status = 'cancelled' and payment_status = 'refunded' from orders where id = u(107))$q$);
call check_true('HT-2b hoàn lần hai trả khoản đã có',
  $q$refund_order(u(107), 'cash', 'x') = 'EXISTING'$q$,
  $q$(select count(*) = 1 from refunds)$q$);
call check_fails('HT-1b lý do chỉ có khoảng trắng', $$select refund_order(u(101), 'cash', E' \t\n ')$$, 'refunds_reason_check');
call check_fails('HT-1c hủy mà không hoàn', $$update orders set status = 'cancelled', cancelled_at = now() where id = u(102)$$, 'ck_orders_cancel_refund');
call check_fails('HT-1c hoàn mà không hủy', $$update orders set payment_status = 'refunded' where id = u(102)$$, 'ck_orders_cancel_refund');

-- HT-3
call check_fails('HT-3 xóa đơn', $$delete from orders$$, 'permission denied');
call check_fails('HT-3 xóa món trong đơn', $$delete from order_items$$, 'permission denied');
call check_fails('HT-3 xóa khoản tiền', $$delete from payments$$, 'permission denied');
call check_fails('HT-3 sửa giá đơn cũ', $$update order_items set unit_price = 1$$, 'permission denied');
call check_fails('HT-3 sửa giảm giá đơn cũ', $$update orders set discount_amount = 1$$, 'permission denied');
call check_fails('HT-3 sửa khoản tiền', $$update payments set amount = 1$$, 'permission denied');
call check_fails('TK-4 sửa nhật ký', $$update audit_logs set amount = 1$$, 'permission denied');

-- CH-1
call check_fails('CH-1 món của A trong danh mục của B',
  $$insert into products (tenant_id, category_id, name) values (u(1), u(42), 'x')$$, 'foreign key');
call check_fails('CH-1 ca của A ở quán của B',
  $$insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id) values (u(79), u(1), u(12), 0, u(31), u(21))$$, 'foreign key');

insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id) values (u(80), u(2), u(12), 0, u(32), u(22));
call check_fails('CH-1 rút két của A trong ca của B',
  $$insert into cash_movements (id, tenant_id, store_id, shift_id, direction, amount, reason, staff_id, device_id)
    values (uuidv7(), u(1), u(11), u(80), 'out', 1000, 'x', u(31), u(21))$$, 'cash_movements_tenant_id_store_id_shift_id_fkey');

-- Ca
call check_fails('CA-1 hai ca cùng mở',
  $$insert into shifts (tenant_id, store_id, opening_cash, opened_by, opened_device_id) values (u(1), u(11), 0, u(31), u(21))$$, 'ux_shifts_open');
call check_fails('CA-4 rút két không lý do',
  $$insert into cash_movements (id, tenant_id, store_id, shift_id, direction, amount, reason, staff_id, device_id)
    values (uuidv7(), u(1), u(11), u(71), 'out', 1000, '', u(31), u(21))$$, 'cash_movements_reason_check');

-- CA-2e: thu rồi rút cùng số tiền, số phải có không đổi mà vẫn phải phát hiện
create temp table seen as select version, expected_cash(u(71)) as cash from shifts where id = u(71);
select sell(u(108), 'A08', 29000, 'cash', u(71));
begin;
update shifts set version = version + 1 where id = u(71) and closed_at is null;
insert into cash_movements (id, tenant_id, store_id, shift_id, direction, amount, reason, staff_id, device_id)
  values (uuidv7(), u(1), u(11), u(71), 'out', 29000, 'Mua đá', u(31), u(21));
commit;
call check_true('CA-2e phát hiện dù số phải có không đổi',
  $q$(select cash from seen) = expected_cash(u(71))$q$,
  $q$close_shift(u(71), (select version from seen), 0, '') = 'SHIFT_CHANGED'$q$,
  $q$(select closed_at is null from shifts where id = u(71))$q$);
call check_fails('CA-2b lệch tiền mà không ghi chú',
  $$select close_shift(u(71), (select version from shifts where id = u(71)), 0, ' ')$$, 'ck_shifts_close_note');
call check_fails('CA-2d số đếm âm',
  $$select close_shift(u(71), (select version from shifts where id = u(71)), -1, 'x')$$, 'counted_cash_check');
call check_true('CA-2c khớp thì không cần ghi chú',
  $q$close_shift(u(71), (select version from shifts where id = u(71)), expected_cash(u(71)), null) = 'CLOSED'$q$);
call check_true('CA-2f đóng lại lần nữa',
  $q$close_shift(u(71), 0, 1, 'x') = 'SHIFT_CLOSED'$q$);
call check_true('HT-1f hoàn khi chưa mở ca',
  $q$refund_order(u(101), 'cash', 'x') = 'SHIFT_REQUIRED'$q$);

-- CA-3b và HT-2c
create temp table frozen as select * from shifts where id = u(71);
call check_true('CA-3b online vào ca đã đóng',
  $q$sell(u(109), 'A09', 29000, 'cash', u(71)) = 'SHIFT_CLOSED'$q$);
call check_true('CA-3b offline vẫn nhận, gắn ca lúc bán',
  $q$sell(u(109), 'A09', 29000, 'cash', u(71), true, true) = 'CREATED'$q$,
  $q$(select review_flags = '{shift_closed}' from orders where id = u(109))$q$,
  $q$(select shift_id = u(71) from payments where order_id = u(109))$q$);
insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id) values (u(72), u(1), u(11), 100000, u(31), u(21));
call check_true('HT-2c hoàn đơn ca trước tính vào ca đang mở',
  $q$refund_order(u(103), 'cash', 'Khách trả') = 'REFUNDED'$q$,
  $q$(select status = 'completed' from orders where id = u(103)) and expected_cash(u(72)) = 71000$q$);
call check_true('CA-2f, CA-3b, HT-2c ca đã đóng không đổi một cột nào',
  $q$(select f::text from frozen f) = (select s::text from shifts s where id = u(71))$q$);

-- CA-2a: đúng ví dụ trong đặc tả
insert into shifts (id, tenant_id, store_id, opening_cash, opened_by, opened_device_id, closed_at, closed_by, closed_device_id,
    expected_cash, counted_cash, close_note)
  values (u(73), u(1), u(11), 500000, u(31), u(21), now(), u(31), u(21), 500000 + 1250000 - 61000 - 200000, 1480000, 'Thối nhầm');
call check_true('CA-2a số phải có 1.489.000, lệch -9.000',
  $q$(select expected_cash = 1489000 and cash_difference = -9000 from shifts where id = u(73))$q$);
