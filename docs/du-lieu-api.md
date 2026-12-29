# Dữ liệu và hợp đồng API

> Khối SQL dưới đây là nguồn đúng về bảng cho tới khi có migration (T-001). Từ đó migration là nguồn đúng, khối SQL được thay bằng đường dẫn.
> Kiểm tra: `node spikes/nm-3-du-lieu/kiem-tra.mjs`. Script chạy đúng các khối SQL này trên PostgreSQL thật, thử các trường hợp khó, và soát bảng đối chiếu ở cuối file.
> Luồng xử lý và trạng thái đơn ở [kien-truc.md](kien-truc.md).

## Quy ước dữ liệu

- **Khóa chính** UUID v7. Thứ gì máy bán hàng tạo ra thì máy đó cấp mã, để gửi lại không thành bản ghi thứ hai.
- **Tiền** là `bigint`, đơn vị đồng. **Thời gian** là `timestamptz`.
- **Ngày kinh doanh** = `((thời điểm at time zone stores.timezone) - stores.day_cutoff)::date`. Server tính, không nhận từ client.
- **Danh sách giá trị cố định** dùng `text` kèm `check`, không dùng kiểu `enum` của PostgreSQL, để thêm giá trị bằng migration thường.
- **Tách quán:** mọi bảng nghiệp vụ có `tenant_id`, bảng bán hàng và bảng tiền có thêm `store_id`. Khóa ngoại gồm cả hai cột đó, nên database tự chặn tham chiếu chéo. EF Core tự lọc theo tenant và quán của phiên. Có test quét mọi bảng để không bảng nào thiếu bộ lọc, trừ `data_protection_keys` là bảng chung của ứng dụng.
- Menu, và do đó trạng thái tạm hết, thuộc `tenant`. Khi có quán thứ hai thì thêm bảng riêng cho từng quán, không phải sửa bảng cũ.
- `bank_transactions` và `invoices` để tới giai đoạn 2.

## Bảng

### Tổ chức và đăng nhập

```sql
create table tenants (
  id                   uuid primary key default uuidv7(),
  name                 text not null,
  tax_threshold        bigint not null default 1000000000 check (tax_threshold > 0),
  tax_warning_percents smallint[] not null default '{70,90}'
);

create table stores (
  id                       uuid primary key default uuidv7(),
  tenant_id                uuid not null references tenants (id),
  name                     text not null,
  address                  text not null default '',               -- in trên hóa đơn tạm
  timezone                 text not null default 'Asia/Ho_Chi_Minh',
  day_cutoff               interval not null default '04:00' check (day_cutoff >= '0' and day_cutoff < '24:00'),
  auto_complete_minutes    smallint not null default 10 check (auto_complete_minutes > 0),
  kds_warn_minutes         smallint not null default 5 check (kds_warn_minutes > 0),
  kds_late_minutes         smallint not null default 10,
  bank_bin                 text,                                   -- mã ngân hàng theo VietQR
  bank_account_number      text,
  bank_account_name        text,
  unique (tenant_id, id),
  check (kds_late_minutes > kds_warn_minutes),
  check (num_nulls(bank_bin, bank_account_number, bank_account_name) in (0, 3))
);

create table devices (
  id                  uuid primary key default uuidv7(),
  tenant_id           uuid not null,
  store_id            uuid not null,
  name                text not null,
  kind                text not null check (kind in ('pos', 'kds', 'display')),
  call_letter         char(1) check (call_letter ~ '^[A-Z]$'),     -- chữ cái của số gọi
  printer_address     text,                                        -- chương trình in dùng, chỉ máy POS
  pairing_code_hash   bytea,                                       -- mã ghép dùng một lần
  pairing_expires_at  timestamptz,
  token_hash          bytea unique,                                -- cookie thiết bị, có sau khi ghép
  registered_at       timestamptz,
  revoked_at          timestamptz,
  foreign key (tenant_id, store_id) references stores (tenant_id, id),
  unique (tenant_id, store_id, id),
  check ((kind = 'pos') = (call_letter is not null)),
  check ((token_hash is null) = (registered_at is null))
);
create unique index ux_devices_call_letter on devices (store_id, call_letter) where revoked_at is null;

create table staff (
  id                       uuid primary key default uuidv7(),
  tenant_id                uuid not null references tenants (id),
  name                     text not null,
  role                     text not null check (role in ('owner', 'staff')),
  is_active                boolean not null default true,
  pin_hash                 text not null,
  failed_pin_attempts      smallint not null default 0,
  pin_locked_until         timestamptz,
  email                    text,                                   -- từ đây xuống chỉ chủ có, để vào trang quản trị
  password_hash            text,
  totp_secret              bytea,                                  -- mã hóa bằng Data Protection
  totp_last_step           bigint,                                 -- chặn dùng lại mã xác thực
  failed_password_attempts smallint not null default 0,
  password_locked_until    timestamptz,
  unique (tenant_id, id),
  check (role = 'owner' or num_nonnulls(email, password_hash, totp_secret) = 0)
);
create unique index ux_staff_email on staff (lower(email));

-- Khóa mã hóa cookie của ASP.NET Core. Cột theo thư viện Data Protection.
create table data_protection_keys (
  id            integer generated by default as identity primary key,
  friendly_name text,
  xml           text
);
```

### Menu

Không xóa món, size hay tùy chọn, chỉ ẩn, vì đơn cũ còn trỏ tới.

```sql
create table categories (
  id        uuid primary key default uuidv7(),
  tenant_id uuid not null references tenants (id),
  name      text not null,
  position  integer not null default 0,
  is_active boolean not null default true,
  unique (tenant_id, id)
);

create table products (
  id          uuid primary key default uuidv7(),
  tenant_id   uuid not null,
  category_id uuid not null,
  name        text not null check (char_length(name) between 1 and 80),
  status      text not null default 'active' check (status in ('active', 'sold_out', 'hidden')),
  position    integer not null default 0,
  foreign key (tenant_id, category_id) references categories (tenant_id, id),
  unique (tenant_id, id)
);

create table variants (                                             -- món không có size vẫn có một dòng, tên rỗng
  id         uuid primary key default uuidv7(),
  tenant_id  uuid not null,
  product_id uuid not null,
  name       text not null default '',
  price      bigint not null check (price >= 0),
  is_default boolean not null default false,
  is_active  boolean not null default true,
  position   integer not null default 0,
  foreign key (tenant_id, product_id) references products (tenant_id, id),
  unique (tenant_id, product_id, id),
  check (is_active or not is_default)
);
create unique index ux_variants_default on variants (product_id) where is_default;

create table modifier_groups (                                      -- min_select > 0 nghĩa là bắt buộc
  id         uuid primary key default uuidv7(),
  tenant_id  uuid not null references tenants (id),
  name       text not null,
  min_select smallint not null default 0 check (min_select >= 0),
  max_select smallint not null default 1 check (max_select >= 1),
  is_active  boolean not null default true,
  unique (tenant_id, id),
  check (min_select <= max_select)
);

create table modifiers (
  id          uuid primary key default uuidv7(),
  tenant_id   uuid not null,
  group_id    uuid not null,
  name        text not null,
  price_delta bigint not null default 0 check (price_delta >= 0),
  is_default  boolean not null default false,
  is_active   boolean not null default true,
  position    integer not null default 0,
  foreign key (tenant_id, group_id) references modifier_groups (tenant_id, id),
  unique (tenant_id, id)
);
create index ix_modifiers_group on modifiers (group_id);

create table product_modifier_groups (
  tenant_id  uuid not null,
  product_id uuid not null,
  group_id   uuid not null,
  position   integer not null default 0,
  primary key (product_id, group_id),
  foreign key (tenant_id, product_id) references products (tenant_id, id),
  foreign key (tenant_id, group_id) references modifier_groups (tenant_id, id)
);
```

### Ca và bán hàng

```sql
create table shifts (
  id               uuid primary key default uuidv7(),
  tenant_id        uuid not null,
  store_id         uuid not null,
  opening_cash     bigint not null check (opening_cash >= 0),
  opened_by        uuid not null,
  opened_device_id uuid not null,
  opened_at        timestamptz not null default now(),
  version          integer not null default 0,                     -- tăng 1 mỗi khi ca có thêm khoản tiền
  closed_by        uuid,
  closed_device_id uuid,
  closed_at        timestamptz,
  expected_cash    bigint,
  counted_cash     bigint check (counted_cash >= 0),
  cash_difference  bigint generated always as (counted_cash - expected_cash) stored,
  close_note       text,
  foreign key (tenant_id, store_id) references stores (tenant_id, id),
  foreign key (tenant_id, opened_by) references staff (tenant_id, id),
  foreign key (tenant_id, closed_by) references staff (tenant_id, id),
  foreign key (tenant_id, store_id, opened_device_id) references devices (tenant_id, store_id, id),
  foreign key (tenant_id, store_id, closed_device_id) references devices (tenant_id, store_id, id),
  unique (tenant_id, store_id, id),
  check (num_nulls(closed_at, closed_by, closed_device_id, expected_cash, counted_cash) in (0, 5)),
  constraint ck_shifts_close_note
    check (closed_at is null or counted_cash = expected_cash or coalesce(close_note, '') ~ '\S')
);
create unique index ux_shifts_open on shifts (store_id) where closed_at is null;

create table orders (
  id                uuid primary key,                              -- máy bán hàng cấp
  tenant_id         uuid not null,
  store_id          uuid not null,
  device_id         uuid not null,
  staff_id          uuid not null,                                 -- người bán
  channel           text not null default 'counter' check (channel in ('counter', 'kiosk', 'web')),
  call_number       text not null check (call_number ~ '^[A-Z](0[1-9]|[1-9][0-9]+)$'),
  business_date     date not null,
  sold_at           timestamptz not null,                          -- giờ bán, kể cả khi bán lúc mất mạng
  created_at        timestamptz not null default now(),            -- giờ server nhận
  status            text not null check (status in ('in_progress', 'ready', 'completed', 'cancelled')),
  payment_status    text not null default 'paid' check (payment_status in ('paid', 'refunded')),
  subtotal          bigint not null check (subtotal >= 0),
  discount_amount   bigint not null default 0,
  discount_staff_id uuid,                                          -- người bấm giảm giá
  total             bigint generated always as (subtotal - discount_amount) stored,
  content_hash      bytea not null,                                -- so nội dung khi gửi lại
  sold_offline      boolean not null default false,
  offline_ticket_at timestamptz,                                   -- lúc server biết quầy đã pha theo phiếu mất mạng
  confirmed_at      timestamptz,                                   -- từ lúc này mới được pha theo KDS
  confirmed_by      text check (confirmed_by in ('pos', 'kds')),
  ready_at          timestamptz,
  completed_at      timestamptz,
  cancelled_at      timestamptz,
  review_flags      text[] not null default '{}',
  foreign key (tenant_id, store_id, device_id) references devices (tenant_id, store_id, id),
  foreign key (tenant_id, staff_id) references staff (tenant_id, id),
  foreign key (tenant_id, discount_staff_id) references staff (tenant_id, id),
  unique (tenant_id, store_id, id),
  check (discount_amount between 0 and subtotal),
  check ((discount_amount > 0) = (discount_staff_id is not null)),
  check ((confirmed_at is null) = (confirmed_by is null)),
  check (status <> 'ready' or ready_at is not null),
  check ((status = 'completed') = (completed_at is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null)),
  constraint ck_orders_cancel_refund check (                       -- HT-1c: hủy và hoàn luôn đi cùng nhau
    (status <> 'cancelled' or payment_status = 'refunded') and
    (payment_status <> 'refunded' or status in ('cancelled', 'completed'))),
  check (review_flags <@ array['price_mismatch', 'item_unavailable', 'options_invalid',
                               'call_number_duplicate', 'shift_closed', 'sold_at_adjusted'])
);
create unique index ux_orders_call_number on orders (store_id, business_date, call_number)
  where not ('call_number_duplicate' = any (review_flags));
create index ix_orders_active on orders (store_id, sold_at) where status in ('in_progress', 'ready');
create index ix_orders_list on orders (store_id, business_date, sold_at desc, id desc);

create table order_items (                                          -- lưu lại tên và giá lúc bán
  id           uuid primary key default uuidv7(),
  tenant_id    uuid not null,
  store_id     uuid not null,
  order_id     uuid not null,
  position     smallint not null,
  product_id   uuid not null,
  variant_id   uuid not null,
  product_name text not null,
  variant_name text not null,
  base_price   bigint not null check (base_price >= 0),            -- giá size
  unit_price   bigint not null,                                    -- giá size + phụ thu tùy chọn
  quantity     smallint not null check (quantity > 0),
  line_total   bigint generated always as (unit_price * quantity) stored,
  note         text not null default '' check (char_length(note) <= 200),
  done_at      timestamptz,
  foreign key (tenant_id, store_id, order_id) references orders (tenant_id, store_id, id),
  foreign key (tenant_id, product_id, variant_id) references variants (tenant_id, product_id, id),
  unique (tenant_id, store_id, id),
  unique (order_id, position),
  check (unit_price >= base_price)
);

create table order_item_modifiers (
  id            uuid primary key default uuidv7(),
  tenant_id     uuid not null,
  store_id      uuid not null,
  order_item_id uuid not null,
  modifier_id   uuid not null,
  group_name    text not null,
  modifier_name text not null,
  price_delta   bigint not null check (price_delta >= 0),
  is_default    boolean not null,                                  -- KDS và phiếu chỉ ghi tùy chọn khác mặc định
  foreign key (tenant_id, store_id, order_item_id) references order_items (tenant_id, store_id, id),
  foreign key (tenant_id, modifier_id) references modifiers (tenant_id, id),
  unique (order_item_id, modifier_id)
);
```

`review_flags` là dấu "để xem lại":

| Dấu | Khi | Từ |
|---|---|---|
| `price_mismatch` | Giá đã thu khác giá server tính | OF-3, BH-8d |
| `item_unavailable` | Có món tạm hết hoặc đã ẩn | BH-8d, BH-8f |
| `options_invalid` | Tùy chọn không còn đúng quy tắc của nhóm | OF-3 |
| `call_number_duplicate` | Trùng số gọi với đơn khác trong ngày | BH-7e |
| `shift_closed` | Tới server sau khi ca đã đóng | CA-3b |
| `sold_at_adjusted` | Giờ máy bán hàng nằm ngoài ca, server kéo về trong khoảng ca mở | OF-2a |

### Tiền và nhật ký

```sql
create table payments (                                             -- giai đoạn 1: mỗi đơn một khoản
  id            uuid primary key,
  tenant_id     uuid not null,
  store_id      uuid not null,
  order_id      uuid not null constraint ux_payments_order unique,
  shift_id      uuid not null,
  business_date date not null,                                     -- ngày nhận tiền, để cộng doanh thu
  method        text not null check (method in ('cash', 'vietqr')),
  amount        bigint not null check (amount >= 0),
  cash_tendered bigint,                                            -- tiền khách đưa
  change_due    bigint generated always as (cash_tendered - amount) stored,
  confirmed_by  uuid not null,                                     -- người thu tiền hoặc xác nhận VietQR
  paid_at       timestamptz not null,
  foreign key (tenant_id, store_id, order_id) references orders (tenant_id, store_id, id),
  foreign key (tenant_id, store_id, shift_id) references shifts (tenant_id, store_id, id),
  foreign key (tenant_id, confirmed_by) references staff (tenant_id, id),
  unique (tenant_id, store_id, id),
  check ((method = 'cash') = (cash_tendered is not null)),
  check (cash_tendered >= amount)
);
create index ix_payments_date on payments (tenant_id, store_id, business_date);
create index ix_payments_shift on payments (shift_id);

create table refunds (
  id            uuid primary key,
  tenant_id     uuid not null,
  store_id      uuid not null,
  payment_id    uuid not null constraint ux_refunds_payment unique,
  shift_id      uuid not null,                                     -- ca và ngày lúc hoàn, không phải lúc bán
  business_date date not null,
  method        text not null check (method in ('cash', 'bank_transfer')),
  amount        bigint not null check (amount >= 0),
  reason        text not null check (reason ~ '\S' and char_length(reason) <= 200),
  staff_id      uuid not null,
  device_id     uuid not null,
  created_at    timestamptz not null default now(),
  foreign key (tenant_id, store_id, payment_id) references payments (tenant_id, store_id, id),
  foreign key (tenant_id, store_id, shift_id) references shifts (tenant_id, store_id, id),
  foreign key (tenant_id, staff_id) references staff (tenant_id, id),
  foreign key (tenant_id, store_id, device_id) references devices (tenant_id, store_id, id)
);
create index ix_refunds_date on refunds (tenant_id, store_id, business_date);
create index ix_refunds_shift on refunds (shift_id);

create table cash_movements (                                       -- nộp và rút tiền két
  id         uuid primary key,
  tenant_id  uuid not null,
  store_id   uuid not null,
  shift_id   uuid not null,
  direction  text not null check (direction in ('in', 'out')),
  amount     bigint not null check (amount > 0),
  reason     text not null check (reason ~ '\S' and char_length(reason) <= 200),
  staff_id   uuid not null,
  device_id  uuid not null,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, store_id, shift_id) references shifts (tenant_id, store_id, id),
  foreign key (tenant_id, staff_id) references staff (tenant_id, id),
  foreign key (tenant_id, store_id, device_id) references devices (tenant_id, store_id, id)
);
create index ix_cash_movements_shift on cash_movements (shift_id);

create table audit_logs (                                           -- chỉ thêm
  id          uuid primary key default uuidv7(),                   -- mở két: máy bán hàng cấp mã
  tenant_id   uuid not null references tenants (id),
  store_id    uuid,                                                -- trống khi sửa giá, vì menu thuộc tenant
  staff_id    uuid not null,
  device_id   uuid,                                                -- trống khi làm trên trang quản trị
  device_name text not null,                                       -- tên thiết bị, hoặc trình duyệt và hệ điều hành
  action      text not null check (action in ('order_cancelled', 'order_refunded', 'order_discounted',
                                              'price_changed', 'drawer_opened')),
  entity_id   uuid,                                                -- đơn, size hoặc tùy chọn liên quan
  amount      bigint,
  details     jsonb not null default '{}',                         -- lý do, giá cũ và giá mới
  occurred_at timestamptz not null default now(),
  recorded_at timestamptz not null default now(),
  foreign key (tenant_id, store_id) references stores (tenant_id, id),
  foreign key (tenant_id, staff_id) references staff (tenant_id, id),
  foreign key (tenant_id, store_id, device_id) references devices (tenant_id, store_id, id),
  check (device_id is null or store_id is not null)
);
create index ix_audit_logs_time on audit_logs (tenant_id, occurred_at desc, id desc);
```

### Quyền của tài khoản database

Ứng dụng chạy bằng `bvl_app`. Migration và sao lưu dùng tài khoản khác. Cột không có trong danh sách `update` thì ứng dụng không sửa được, kể cả khi code sai (HT-3).

```sql
create role bvl_app nologin;
grant select, insert on all tables in schema public to bvl_app;
grant update on tenants, stores, devices, staff, data_protection_keys,
  categories, products, variants, modifier_groups, modifiers, product_modifier_groups to bvl_app;
grant delete on product_modifier_groups to bvl_app;
grant update (version, closed_by, closed_device_id, closed_at, expected_cash, counted_cash, close_note)
  on shifts to bvl_app;
grant update (status, payment_status, offline_ticket_at, confirmed_at, confirmed_by,
  ready_at, completed_at, cancelled_at) on orders to bvl_app;
grant update (done_at) on order_items to bvl_app;
```

## Quy ước API

- Đường dẫn bắt đầu bằng `/api`, danh từ số nhiều tiếng Anh. JSON dùng `camelCase`. Thời gian theo ISO 8601 kèm múi giờ. Tiền là số nguyên.
- **Không có phương thức `DELETE`.** Ẩn, thu hồi và hủy là cập nhật.
- **Khóa chống trùng** là `id` do client tạo trong thân yêu cầu. Gửi lại cùng `id` trả `200` với bản ghi đang có, lần đầu trả `201`.
- **Phân trang** bằng con trỏ: `?cursor=&limit=` (mặc định 50, tối đa 200), trả `{ "items": [], "nextCursor": null }`.
- **Lỗi** theo `ProblemDetails`, luôn có `code`. Dữ liệu kèm theo nằm cùng cấp với `code`.
- Id thuộc tenant hoặc quán khác luôn cho `404 NOT_FOUND`, dù nằm trên đường dẫn, trong thân yêu cầu hay là `id` client tự tạo (CH-1).
- **Phiên:** cookie `HttpOnly`, `Secure` (trừ môi trường `Development`, QD-42), `SameSite=Strict`. Cookie thiết bị và cookie người dùng tách riêng.

| Quyền | Nghĩa |
|---|---|
| Công khai | Chưa cần thiết bị hay đăng nhập, có giới hạn số lần gọi |
| Thiết bị | Cookie của thiết bị đã đăng ký, chưa thu hồi |
| Nhân viên | Thiết bị POS, và người đang đăng nhập bằng PIN. Chủ cũng dùng được |
| Chủ | Đăng nhập quản trị hai lớp |

## Endpoint

| Endpoint | Quyền | Việc |
|---|---|---|
| `POST /api/devices/pair` | Công khai | Đổi mã ghép lấy cookie thiết bị |
| `GET /api/devices` | Chủ | Danh sách thiết bị |
| `POST /api/devices` | Chủ | Tạo thiết bị, trả mã ghép 8 ký tự, hết hạn sau 10 phút |
| `PUT /api/devices/{id}` | Chủ | `{name, printerAddress}` |
| `POST /api/devices/{id}/revoke` | Chủ | Thu hồi. Máy còn đơn chưa đồng bộ thì phải đồng bộ trước |
| `POST /api/session/pin` | Thiết bị | `{staffId, pin}`. Chỉ máy POS |
| `POST /api/session/logout` | Thiết bị | Thoát người đang đăng nhập, thiết bị vẫn đăng ký |
| `POST /api/admin/session` | Công khai | `{email, password, totpCode}` trong một lần gửi. Sai phần nào cũng trả cùng một lỗi |
| `POST /api/admin/session/logout` | Chủ | Thoát trang quản trị |
| `GET /api/staff` | Chủ | Danh sách nhân viên |
| `POST /api/staff` | Chủ | Thêm nhân viên |
| `PUT /api/staff/{id}` | Chủ | Đổi tên, PIN, cho nghỉ |
| `GET /api/store` | Chủ | Cấu hình quán và mốc doanh thu năm |
| `PUT /api/store` | Chủ | Sửa cấu hình trên |
| `GET /api/pos/state` | Thiết bị | Mọi thứ POS cần giữ để chạy offline: thiết bị, quán, danh sách tên nhân viên, người đang đăng nhập, menu đang bán và tạm hết, ca đang mở, số gọi lớn nhất đã dùng hôm nay theo chữ cái của máy, giờ server |
| `GET /api/menu` | Thiết bị | Menu đang bán và tạm hết |
| `PUT /api/products/{id}/availability` | Nhân viên | `{soldOut}`. Chỉ đổi giữa đang bán và tạm hết, món đang ẩn thì từ chối |
| `GET /api/admin/menu` | Chủ | Menu đầy đủ, kể cả phần đã ẩn |
| `POST /api/categories` | Chủ | Thêm danh mục |
| `PUT /api/categories/{id}` | Chủ | Sửa, sắp xếp, ẩn danh mục |
| `POST /api/products` | Chủ | Thêm món kèm size và nhóm tùy chọn dùng cho món |
| `PUT /api/products/{id}` | Chủ | Sửa món, size, giá, trạng thái, nhóm tùy chọn. Size bị bỏ thì thành ẩn |
| `POST /api/modifier-groups` | Chủ | Thêm nhóm kèm các tùy chọn |
| `PUT /api/modifier-groups/{id}` | Chủ | Sửa nhóm, tùy chọn, phụ thu |
| `POST /api/orders/check` | Nhân viên | Kiểm giỏ và số gọi, không lưu gì. Trả tổng tiền và chuỗi VietQR có sẵn số tiền |
| `POST /api/orders` | Nhân viên, hoặc Thiết bị khi `soldOffline` | Lưu đơn đã trả tiền |
| `PUT /api/orders/{id}/confirmation` | Thiết bị | Cho phép pha theo KDS (QD-30). POS gọi khi nhận được phản hồi, KDS gọi khi quầy pha bấm "Không có phiếu" |
| `GET /api/orders/active` | Thiết bị | Đơn "Đang làm" và "Sẵn sàng", theo giờ bán, kèm giờ server và ngưỡng thời gian. KDS và màn hình gọi số cùng dùng |
| `GET /api/orders` | Nhân viên hoặc Chủ | Lọc `businessDate`, `status`, `callNumber`, `needsReview`. Phân trang |
| `GET /api/orders/{id}` | Nhân viên hoặc Chủ | Chi tiết một đơn, dùng cả để in lại |
| `PUT /api/orders/{id}/items/{itemId}/done` | Thiết bị | `{done}`. Món cuối xong thì đơn "Sẵn sàng" |
| `PUT /api/orders/{id}/ready` | Thiết bị | `{ready}`. `true` là xong cả đơn, `false` là hoàn tác |
| `POST /api/orders/{id}/refund` | Nhân viên | `{id, reason, method}`. Đơn chưa hoàn tất thì hủy và hoàn, đơn hoàn tất thì chỉ hoàn |
| `GET /api/shifts/current` | Nhân viên | Ca đang mở, số phải có và `version` |
| `POST /api/shifts` | Nhân viên | `{id, openingCash}`. Mở ca |
| `POST /api/shifts/{id}/cash-movements` | Nhân viên | `{id, direction, amount, reason}` |
| `POST /api/shifts/{id}/close` | Nhân viên | `{version, countedCash, note, pendingOrders}` |
| `POST /api/drawer-openings` | Thiết bị | `{id, staffId, orderId, reason, openedAt}`. Ghi nhật ký mở két, gửi lại được sau khi mất mạng |
| `GET /api/shifts` | Chủ | Danh sách ca. Phân trang |
| `GET /api/reports/revenue` | Chủ | `from`, `to`, `groupBy=day\|week\|month\|shift`, `channel`, `method` |
| `GET /api/reports/products` | Chủ | Món bán chạy theo `from`, `to` |
| `GET /api/reports/hours` | Chủ | Số đơn theo giờ trong ngày, theo `from`, `to` |
| `GET /api/reports/tax-threshold` | Chủ | Doanh thu năm của tenant, phần trăm so với mốc, mức cảnh báo đã chạm |
| `GET /api/audit-logs` | Chủ | Lọc `action`, `from`, `to`. Phân trang |

**Chương trình in** (chạy ở `http://127.0.0.1:9101`): `GET /health`, `POST /tickets`, `POST /receipts`, `POST /drawer`. `/tickets` và `/receipts` nhận ảnh do trang POS vẽ (QD-38). Chỉ nhận yêu cầu có `Origin` là trang POS. Cách cấp quyền trong Chrome ở [van-hanh.md](van-hanh.md). Chỉ nhận lệnh và in, không giữ dữ liệu bán hàng. Trả thành công chỉ khi máy in nhận lệnh.

**Kiểm tra sống:** `GET /api/health`, công khai, trả `{databaseTime}` đọc từ PostgreSQL. Không đọc được thì `500`.

**Thiết bị và tài khoản chủ đầu tiên** tạo bằng lệnh trên server, vì lúc đó chưa ai đăng nhập được. Chủ mất điện thoại nhận mã xác thực thì cũng đặt lại bằng lệnh đó.

### Menu

`GET /api/menu` trả danh mục và món theo `position`, rồi theo tên. Bỏ mọi thứ đã ẩn, món không còn size nào, và danh mục không còn món nào.

```json
{
  "categories": [
    { "id": "…", "name": "Cà phê", "products": [
      { "id": "…", "name": "Cà phê sữa đá", "soldOut": false,
        "variants": [{ "id": "…", "name": "M", "price": 29000, "isDefault": true }],
        "modifierGroupIds": ["…"] }
    ] }
  ],
  "modifierGroups": [
    { "id": "…", "name": "Đường", "minSelect": 1, "maxSelect": 1,
      "modifiers": [{ "id": "…", "name": "Ít đường", "priceDelta": 0, "isDefault": false }] }
  ]
}
```

### Trạng thái máy bán hàng

`GET /api/pos/state`. `currentStaff` và `shift` là `null` khi chưa đăng nhập, chưa mở ca. `lastCallNumber` là số lớn nhất hôm nay theo chữ cái của máy, chưa bán đơn nào thì `0`.

```json
{
  "serverTime": "2027-01-05T09:12:30+07:00",
  "businessDate": "2027-01-05",
  "device": { "id": "…", "name": "Quầy", "callLetter": "A" },
  "store": { "name": "Bếp & Ly", "address": "", "timezone": "Asia/Ho_Chi_Minh", "dayCutoff": "04:00" },
  "staff": [{ "id": "…", "name": "Lan" }],
  "currentStaff": { "id": "…", "name": "Lan", "role": "staff" },
  "shift": { "id": "…", "openedAt": "2027-01-05T06:30:00+07:00", "version": 12 },
  "lastCallNumber": 7,
  "menu": {}
}
```

`menu` có dạng như `GET /api/menu`.

### Đơn đang làm

`GET /api/orders/active`, theo `soldAt` tăng dần. `modifiers` là tên các tùy chọn khác mặc định, giữ nguyên văn.

```json
{
  "serverTime": "2027-01-05T09:12:30+07:00",
  "warnMinutes": 5,
  "lateMinutes": 10,
  "orders": [
    { "id": "…", "callNumber": "A08", "status": "in_progress",
      "soldAt": "2027-01-05T09:12:28+07:00", "createdAt": "2027-01-05T09:12:28+07:00",
      "confirmedAt": null, "readyAt": null,
      "items": [{ "id": "…", "productName": "Cà phê sữa đá", "variantName": "M", "quantity": 1,
                  "note": "", "modifiers": ["Ít đường"], "doneAt": null }] }
  ]
}
```

### Tạo đơn

```json
{
  "id": "0198c7a2-5b1e-7c3d-9a41-6f0e2d8b7c11",
  "callNumber": "A08",
  "shiftId": "0198c6f0-1a2b-7d4e-8f90-a1b2c3d4e5f6",
  "staffId": "0198c000-0000-7000-8000-000000000002",
  "soldAt": "2027-01-05T09:12:30+07:00",
  "soldOffline": false,
  "ticketPrinted": false,
  "items": [
    {
      "variantId": "0198c000-0000-7000-8000-000000000101",
      "productName": "Cà phê sữa đá", "variantName": "M", "basePrice": 29000,
      "quantity": 1, "note": "",
      "modifiers": [
        { "modifierId": "0198c000-0000-7000-8000-000000000201",
          "groupName": "Đường", "name": "Ít đường", "priceDelta": 0, "isDefault": false }
      ]
    }
  ],
  "discountAmount": 0,
  "discountStaffId": null,
  "total": 29000,
  "payment": { "id": "0198c7a2-5b1e-7c3d-9a41-6f0e2d8b7c12", "method": "cash", "cashTendered": 50000 }
}
```

Có hai cách nhận, thứ tự xử lý ở [kien-truc.md](kien-truc.md), mục "Server nhận đơn":

| Cách nhận | Khi | Đơn có vấn đề |
|---|---|---|
| Kiểm chặt | Tiền mặt, `soldOffline: false` | Trả lỗi, không lưu gì |
| Tiền đã nhận | VietQR, hoặc `soldOffline: true` | Vẫn lưu, gắn `review_flags`. Tên và giá lấy từ yêu cầu, vì đó là thứ khách đã trả và phiếu đã in |

- `ticketPrinted` nghĩa là quầy pha đã có phiếu bán lúc mất mạng.
- `content_hash` là SHA-256 của `callNumber`, `items`, `discountAmount`, `total`, `payment`. Không gồm `soldAt`, `soldOffline`, `ticketPrinted`, `staffId`, `shiftId`, vì các trường này được phép khác khi gửi lại.
- Đơn kiểm chặt lấy `sold_at` là giờ server. Đơn "tiền đã nhận" lấy `soldAt`, POS đã chỉnh theo độ lệch với giờ server đo được lần cuối có mạng. Server kéo về trong khoảng ca mở nếu nằm ngoài.

### Mã lỗi

| HTTP | `code` | Khi | Kèm theo |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | Thiếu hoặc sai trường. Gồm lý do trống, số đếm trống hoặc âm, lệch tiền mà không ghi chú, cách hoàn không hợp lệ | `errors` theo trường |
| 400 | `PAIRING_CODE_INVALID` | Mã ghép sai, hết hạn hoặc đã dùng | |
| 401 | `DEVICE_NOT_REGISTERED` | Thiết bị lạ hoặc đã thu hồi. Kiểm tra trước PIN | |
| 401 | `SESSION_REQUIRED` | Chưa đăng nhập hoặc phiên hết hạn | |
| 401 | `LOGIN_FAILED` | Sai PIN, hoặc sai email, mật khẩu hay mã xác thực | `attemptsLeft` (chỉ PIN) |
| 403 | `FORBIDDEN` | Đúng người nhưng không đủ quyền | |
| 404 | `NOT_FOUND` | Không có, hoặc của tenant hay quán khác | |
| 409 | `PRICE_CHANGED` | Giá lệch | `items` với giá mới, `total` |
| 409 | `ITEM_SOLD_OUT` | Có món tạm hết hoặc đã ẩn | `items` |
| 409 | `ITEM_OPTIONS_INVALID` | Thiếu nhóm bắt buộc, chọn quá số tối đa, hoặc tùy chọn đã ẩn | `items` |
| 409 | `CALL_NUMBER_TAKEN` | Số gọi đã có đơn khác dùng trong ngày | `nextCallNumber` |
| 409 | `ORDER_CONFLICT` | Cùng `id` nhưng khác nội dung | `order` đang có |
| 409 | `ORDER_NOT_CONFIRMED` | KDS bấm xong khi đơn chưa được phép pha theo KDS | |
| 409 | `INVALID_TRANSITION` | Chuyển trạng thái không có trong bảng ở `kien-truc.md` | `order` đang có |
| 409 | `SHIFT_REQUIRED` | Chưa mở ca | |
| 409 | `SHIFT_ALREADY_OPEN` | Quán đã có ca đang mở | `shift` |
| 409 | `SHIFT_CLOSED` | Ca đã đóng | `shift` |
| 409 | `SHIFT_CHANGED` | Có khoản tiền mới từ lúc hiện số phải có | `shift` với số mới |
| 409 | `UNSYNCED_ORDERS` | Máy đang đóng ca còn đơn chưa đồng bộ | `pendingOrders` |
| 429 | `LOGIN_LOCKED` | Sai 5 lần | `lockedUntil` |
| 429 | `RATE_LIMITED` | Gọi quá nhiều | |

**Lỗi rõ ràng và mất phản hồi:** phản hồi 4xx có `code` là lỗi rõ ràng (OF-1e). Còn lại, gồm hết 3 giây, đứt kết nối, 5xx, hay trang lỗi của tầng trung gian không có `code`, đều là mất phản hồi (OF-1d).

### Cách tính

- **Số phải có** theo công thức ở [đặc tả](dac-ta.md), mục "Đóng ca lệch tiền", cộng từ `payments`, `refunds`, `cash_movements` theo `shift_id`.
- **Doanh thu** = tổng `payments.amount` − tổng `refunds.amount`, mỗi bên theo `business_date` hoặc `shift_id` của chính nó. Lọc theo cách trả tiền thì khoản hoàn đi theo cách khách **đã trả**, không theo cách hoàn.
- **Doanh thu theo ca đã đóng** hiện số đã chốt, và một dòng riêng cho đơn tới sau khi đóng ca.
- **Món bán chạy và số đơn theo giờ** đếm đơn không bị hủy theo `business_date` và `sold_at`. Đơn đã hoàn sau khi hoàn tất vẫn đếm, vì món đã pha.

## Sự kiện realtime

Một hub `/hubs/store`, vào bằng cookie thiết bị hoặc cookie quản trị. Server tự đưa kết nối vào nhóm của quán, client không chọn nhóm. Một sự kiện `changed` với `{ "topic": "..." }`, gửi **sau khi** transaction xong:

| `topic` | Gửi khi | Ai tải lại gì |
|---|---|---|
| `orders` | Đơn mới, xác nhận, đổi trạng thái, hoàn tiền | KDS và màn hình gọi số: `GET /api/orders/active`. POS: danh sách đơn nếu đang mở |
| `menu` | Sửa menu, báo tạm hết, bán lại | POS: `GET /api/menu` |
| `shift` | Mở, đóng ca, có khoản tiền mới | POS: `GET /api/shifts/current` |
| `store` | Đổi cấu hình, thiết bị, nhân viên | Mọi màn hình: tải lại cấu hình của mình |

Khung repo (NM-4) mới có hub, chưa có đăng nhập và nhóm. Nó chỉ gửi tin thử `test` cho chính kết nối vừa vào, bỏ khi làm `changed`.

Client gộp các sự kiện cùng `topic` tới trong lúc đang tải thành một lần tải thêm.

## Đối chiếu yêu cầu

Mọi yêu cầu trong [đặc tả](dac-ta.md) dùng được các bảng ở trên, không cần thêm bảng. "Ở POS" nghĩa là làm trên máy bán hàng, không cần API riêng. Mã con không ghi ở đây thì `kiem-tra.mjs` báo lỗi.

| Mã | Bảng | API | Đáp ứng thế nào |
|---|---|---|---|
| BH-1 | `products`, `variants`, `modifier_groups`, `modifiers`, `product_modifier_groups`, `order_item_modifiers` | `GET /api/menu`, `POST /api/orders` | `min_select`, `max_select`. POS chặn, server kiểm lại bằng `ITEM_OPTIONS_INVALID` |
| BH-2 | `variants`, `modifiers`, `orders`, `order_items` | `POST /api/orders` | Server tính từ menu, lệch thì `PRICE_CHANGED` |
| BH-3 | `order_items` | `POST /api/orders`, `GET /api/orders/active` | `note` giữ nguyên văn, tối đa 200 ký tự |
| BH-4 | `orders`, `audit_logs` | `POST /api/orders` | `discount_amount`, `discount_staff_id`. Database chặn giảm quá tạm tính |
| BH-5 | `payments` | `POST /api/orders` | `cash_tendered`, `change_due` |
| BH-6 | `stores`, `payments`, `orders` | `POST /api/orders/check`, `POST /api/orders` | Chuỗi VietQR từ tài khoản của quán. Chưa bấm xác nhận thì chưa có đơn, nên KDS không thấy. `confirmed_by` lưu người bấm |
| BH-7 | `orders`, `payments` | `POST /api/orders` | Khóa chính do POS cấp, một khoản tiền mỗi đơn. BH-7a: hai lần chạm dùng cùng `id`. BH-7b: trả đơn đang có. BH-7c: `content_hash`. BH-7d: khác `id` là hai đơn. BH-7e: `ux_orders_call_number`, xem `kien-truc.md` |
| BH-8 | `products`, `orders` | `GET /api/menu`, `POST /api/orders/check`, `POST /api/orders` | BH-8a, BH-8b: `topic` `menu` rồi POS so lại giỏ. BH-8c: `ITEM_SOLD_OUT`. BH-8d, BH-8f: nhận kiểu "tiền đã nhận", gắn `item_unavailable`, `price_mismatch`. BH-8e: đổi trạng thái món không đụng `orders` |
| HT-1 | `orders`, `payments`, `refunds`, `shifts`, `audit_logs` | `POST /api/orders/{id}/refund` | HT-1a, HT-1c: một transaction và `ck_orders_cancel_refund`. HT-1b: `reason`. HT-1d, HT-1e: `refunds.method`, đơn tiền mặt chỉ nhận `cash`. HT-1f: `SHIFT_REQUIRED`. HT-1g: ở POS |
| HT-2 | `orders`, `payments`, `refunds`, `shifts`, `audit_logs` | `POST /api/orders/{id}/refund`, `GET /api/orders` | HT-2a: giữ `completed`. HT-2b: `ux_refunds_payment`, trả khoản hoàn đã có. HT-2c: `refunds.shift_id`, `refunds.business_date` lúc hoàn |
| HT-3 | `orders`, `order_items`, `payments`, `refunds` | – | Không có `DELETE`. Quyền theo cột của `bvl_app` |
| KD-1 | `orders`, `order_items`, `order_item_modifiers` | `GET /api/orders/active` | `ix_orders_active`, `topic` `orders` |
| KD-2 | `stores`, `orders` | `GET /api/orders/active`, `PUT /api/store` | `kds_warn_minutes`, `kds_late_minutes` so với `sold_at` |
| KD-3 | `orders`, `order_items` | `PUT /api/orders/{id}/items/{itemId}/done`, `PUT /api/orders/{id}/ready` | `done_at`, `ready_at`. Hoàn tác chỉ bỏ `done_at` của những món xong đúng lúc `ready_at`, nên món xong trước đó giữ nguyên |
| GS-1 | `orders`, `stores` | `GET /api/orders/active`, `PUT /api/store` | `auto_complete_minutes`, việc chạy nền mỗi 30 giây |
| GS-2 | – | `GET /api/orders/active` | Màn hình tự biết: hub đứt, hoặc quá 30 giây chưa tải lại được |
| MN-1 | `categories`, `products`, `variants`, `modifier_groups`, `modifiers`, `product_modifier_groups`, `audit_logs` | `GET /api/admin/menu`, `POST /api/categories`, `PUT /api/categories/{id}`, `POST /api/products`, `PUT /api/products/{id}`, `POST /api/modifier-groups`, `PUT /api/modifier-groups/{id}` | Đơn cũ giữ tên và giá trong `order_items`. Nhật ký `price_changed` cho cả size và phụ thu |
| MN-2 | `products` | `PUT /api/products/{id}/availability`, `PUT /api/products/{id}` | MN-2a: nhân viên chỉ có endpoint đầu |
| CA-1 | `shifts` | `POST /api/shifts`, `GET /api/shifts/current` | `ux_shifts_open`. Bán khi chưa mở ca: `SHIFT_REQUIRED` |
| CA-2 | `shifts`, `payments`, `refunds`, `cash_movements` | `GET /api/shifts/current`, `POST /api/shifts/{id}/close` | CA-2a: công thức. CA-2b, CA-2c: `ck_shifts_close_note`. CA-2d: `counted_cash`. CA-2e: `version`. CA-2f: số chốt lưu trên `shifts`, mọi lệnh sửa đòi `closed_at is null`. CA-2g: không xét trạng thái đơn |
| CA-3 | `shifts`, `orders`, `payments` | `POST /api/shifts/{id}/close`, `POST /api/orders` | CA-3a: POS đếm hàng đợi, server kiểm `pendingOrders`. CA-3b: `payments.shift_id` là ca lúc bán, gắn `shift_closed` |
| CA-4 | `cash_movements`, `shifts` | `POST /api/shifts/{id}/cash-movements` | `amount`, `reason` bắt buộc |
| BC-1 | `payments`, `refunds`, `orders`, `shifts` | `GET /api/reports/revenue`, `GET /api/shifts` | Mục "Cách tính" |
| BC-2 | `orders`, `order_items` | `GET /api/reports/products`, `GET /api/reports/hours` | Mục "Cách tính" |
| BC-3 | `tenants`, `payments`, `refunds` | `GET /api/reports/tax-threshold`, `GET /api/store`, `PUT /api/store` | `tax_threshold`, `tax_warning_percents`, cộng theo `tenant_id` và năm |
| IN-1 | `orders`, `order_items`, `order_item_modifiers`, `devices` | `GET /api/orders/{id}`, `PUT /api/devices/{id}` | POS gửi nội dung cho chương trình in sau khi đơn đã được lưu |
| IN-2 | `stores`, `orders`, `payments` | `GET /api/orders/{id}` | Tên và địa chỉ quán từ `stores` |
| IN-3 | `audit_logs` | `POST /api/drawer-openings` | `drawer_opened`, mã do POS cấp nên gửi lại không trùng |
| TK-1 | `devices` | `POST /api/devices`, `POST /api/devices/pair`, `GET /api/devices`, `POST /api/devices/{id}/revoke` | `token_hash`. Không có cookie thiết bị thì từ chối trước khi xét PIN |
| TK-2 | `staff` | `POST /api/session/pin`, `POST /api/session/logout`, `GET /api/staff`, `POST /api/staff`, `PUT /api/staff/{id}` | `failed_pin_attempts`, `pin_locked_until`. Cột "Quyền" của endpoint |
| TK-3 | `staff`, `data_protection_keys` | `POST /api/admin/session`, `POST /api/admin/session/logout` | `password_hash`, `totp_secret`, `totp_last_step` |
| TK-4 | `audit_logs` | `GET /api/audit-logs` | Ghi trong cùng transaction với việc chính. `staff_id`, `occurred_at`, `device_name` |
| OF-1 | – | `GET /api/pos/state` | Ở POS, xem `kien-truc.md`, mục "Dữ liệu trên máy bán hàng": OF-1a, OF-1b, OF-1c, OF-1d. OF-1e: quy tắc dưới bảng mã lỗi |
| OF-2 | `orders`, `payments` | `POST /api/orders`, `PUT /api/orders/{id}/confirmation` | OF-2a: `sold_at`, `payments.shift_id`, `business_date`. OF-2b: `offline_ticket_at`, `confirmed_at`, xem `kien-truc.md`. OF-2c, OF-2d: hàng đợi ở POS |
| OF-3 | `orders`, `order_items` | `POST /api/orders`, `GET /api/orders` | Lưu giá đã thu, gắn `price_mismatch`, lọc bằng `needsReview` |
| OF-4 | – | `POST /api/orders` | OF-4a, OF-4c: khóa nút ở POS. OF-4b: gửi lại với `soldOffline: true` |
| CH-1 | `tenants`, `stores` | mọi endpoint | Khóa ngoại kép, bộ lọc của EF Core, `NOT_FOUND` |
| CH-2 | mọi bảng | – | `pg_dump` cả database, đối chiếu bằng `GET /api/reports/revenue` |

## Dữ liệu mẫu

Nạp bằng một lệnh, chạy lại không nhân đôi, từ chối chạy ở môi trường thật. PIN và mật khẩu mẫu chỉ dùng cho máy dev.

**Bộ nền** (T-001):
- 1 tenant, 1 quán, 2 người: Chủ và Lan (nhân viên).
- 4 thiết bị: POS chữ `A`, POS chữ `B` (để thử hai máy), KDS, màn hình gọi số.
- Tài khoản nhận tiền là số giả.
- 1 ca đang mở, để T-002 đến T-005 bán được trước khi có màn hình mở ca (T-008).

Tên tùy chọn phải tự đủ nghĩa ("Ít đường", không phải "Ít"), vì đơn, KDS và phiếu chỉ ghi tên này, không ghép với tên nhóm.

| Nhóm tùy chọn | Chọn | Tùy chọn (đậm là mặc định) |
|---|---|---|
| Đường | bắt buộc, 1 | Ít đường, **Vừa đường**, Nhiều đường |
| Đá | bắt buộc, 1 | Không đá, Ít đá, **Vừa đá** |
| Sữa | bắt buộc, 1 | **Sữa đặc**, Sữa tươi, Sữa yến mạch +8.000 |
| Topping | 0 đến 3 | Trân châu +5.000, Thạch cà phê +5.000, Kem muối +10.000 |
| Làm nóng | bắt buộc, 1, không có mặc định | Làm nóng, Không làm nóng |

| Danh mục | Món và giá (nghìn đồng, M/L là size) | Nhóm tùy chọn |
|---|---|---|
| Cà phê | Cà phê sữa đá 29/35, Cà phê đen 25/30, Bạc xỉu 32/38, Cà phê muối 35, Americano 35/42, Latte 45/52, Cold brew 45 | Đường, Đá. Thêm Sữa cho Bạc xỉu và Latte |
| Trà | Trà đào 39/45, Trà vải 39/45, Trà sen vàng 42/49, Trà tắc 25/30, Trà sữa truyền thống 35/42, "Trà sữa ô long nướng kem trứng muối, trân châu đường đen nhỏ" 55 | Đường, Đá, Topping |
| Đá xay | Matcha đá xay 55, Socola đá xay 55, Cà phê đá xay 52 | Đường, Topping |
| Bánh | Croissant bơ 32, Bánh mì que 15, Tiramisu 45, Bánh chuối 28 | Làm nóng cho Croissant bơ và Bánh mì que |

Món có hai size thì M là mặc định. Món một giá có một size tên rỗng, cũng là mặc định.

Đủ các ca cần thử: 20 món, 5 nhóm, món có và không có size, tên món 60 ký tự, nhóm bắt buộc không có mặc định (BH-1), một món tạm hết (Trà vải), một món ẩn (Cold brew), và một ghi chú 200 ký tự trong bộ bán hàng.

**Bộ bán hàng** (T-019, để đối chứng báo cáo): 14 ngày, mỗi ngày 2 ca, khoảng 60 đơn, sinh từ hạt ngẫu nhiên cố định nên lần nào cũng ra cùng con số. Có đủ: tiền mặt và VietQR, giảm giá, hủy, hoàn sang ngày sau, hoàn đơn VietQR bằng tiền mặt, nộp và rút két, ca lệch tiền, đơn offline có dấu, đơn bán trước và sau 04:00.

**Tenant thứ hai** chỉ có trong test của CH-1, không nằm trong dữ liệu mẫu.
