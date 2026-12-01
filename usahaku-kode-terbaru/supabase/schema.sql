-- =====================================================================
-- UsahaKu - Business Control Center
-- Skema database PostgreSQL untuk Supabase (PostgreSQL 15+)
-- STATUS: BELUM DIUJI. Jalankan di proyek Supabase baru (kosong) lewat
-- SQL Editor, lalu laporkan error jika ada.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- ENUM ----------
create type app_role       as enum ('owner','admin','karyawan');
create type member_status  as enum ('pending','active','rejected','suspended');
create type account_type   as enum ('cash','bank','ewallet');
create type fin_type       as enum ('income','expense','capital','transfer_in','transfer_out');
create type pay_method     as enum ('cash','transfer','qris');
create type pay_status     as enum ('unpaid','partial','paid');
create type doc_status     as enum ('completed','returned','void');
create type move_type      as enum ('purchase_in','sale_out','sale_return_in','purchase_return_out',
                                    'adjustment_in','adjustment_out','damaged','lost','expired','opname');
create type att_status     as enum ('hadir','terlambat','izin','sakit','cuti','alfa');
create type payroll_status as enum ('draft','approved','paid');
create type pitem_type     as enum ('allowance','bonus','overtime','deduction','kasbon','loan');

-- ---------- TABEL INTI ----------
create table businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_path text,
  address text,
  phone text,
  email text,
  description text,
  owner_name text,
  tax_id text,
  bank_info jsonb not null default '{}',
  invoice_seq bigint not null default 0,
  work_start time not null default '08:00',
  late_tolerance_min int not null default 10,
  timezone text not null default 'Asia/Jakarta',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  avatar_path text,
  registered_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete restrict,
  user_id uuid not null references profiles(id) on delete cascade,
  role app_role not null default 'karyawan',
  status member_status not null default 'pending',
  approved_by uuid references profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);
-- Hanya boleh ada satu Owner per usaha
create unique index one_owner_per_business on business_members(business_id) where role = 'owner';
create index on business_members(user_id);

-- Log pendaftaran + status pengiriman email notifikasi ke Owner
create table registrations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  user_id uuid not null references profiles(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  notify_status text not null default 'pending' check (notify_status in ('pending','sent','failed')),
  notify_attempts int not null default 0,
  notify_error text,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- KEUANGAN ----------
create table accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  name text not null,
  type account_type not null,
  bank_name text,
  account_number text,
  opening_balance numeric(16,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (business_id, name)
);

create table transaction_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  name text not null,
  kind text not null check (kind in ('income','expense')),
  unique (business_id, name, kind)
);

create table financial_transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  account_id uuid not null references accounts(id),
  category_id uuid references transaction_categories(id),
  type fin_type not null,
  amount numeric(16,2) not null check (amount > 0),
  trx_date date not null default current_date,
  description text,
  ref_type text,          -- 'sale','purchase','payroll','sale_return','transfer', dst
  ref_id uuid,
  transfer_group uuid,
  reconciled boolean not null default false,
  reconciled_at timestamptz,
  voided_at timestamptz,
  voided_by uuid,
  void_reason text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on financial_transactions(business_id, trx_date);
create index on financial_transactions(account_id);
create index on financial_transactions(ref_type, ref_id);

-- ---------- STOK ----------
create table product_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  name text not null,
  unique (business_id, name)
);

create table products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  category_id uuid references product_categories(id),
  sku text not null,
  barcode text,
  name text not null,
  photo_path text,
  cost_price numeric(16,2) not null default 0 check (cost_price >= 0),
  sell_price numeric(16,2) not null default 0 check (sell_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  has_expiry boolean not null default false,
  expiry_date date,
  is_active boolean not null default true,   -- hapus aman = nonaktifkan
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, sku)
);
create index on products(business_id, name);
create index on products(barcode);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  product_id uuid not null references products(id),
  movement_type move_type not null,
  qty_change integer not null check (qty_change <> 0),
  stock_after integer,
  unit_cost numeric(16,2),
  ref_type text,
  ref_id uuid,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on stock_movements(product_id, created_at desc);
create index on stock_movements(business_id, created_at desc);

-- ---------- PENJUALAN & PEMBELIAN ----------
create table customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  name text not null,
  phone text,
  address text,
  created_at timestamptz not null default now()
);

create table sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  invoice_no text not null,
  customer_id uuid references customers(id),
  sale_date timestamptz not null default now(),
  subtotal numeric(16,2) not null default 0,
  discount numeric(16,2) not null default 0 check (discount >= 0),
  total numeric(16,2) not null default 0 check (total >= 0),
  payment_method pay_method not null,
  account_id uuid references accounts(id),
  amount_paid numeric(16,2) not null default 0,
  payment_status pay_status not null default 'unpaid',
  due_date date,
  status doc_status not null default 'completed',
  return_reason text,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (business_id, invoice_no)
);
create index on sales(business_id, sale_date desc);

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  sale_id uuid not null references sales(id) on delete restrict,
  product_id uuid not null references products(id),
  qty integer not null check (qty > 0),
  unit_price numeric(16,2) not null check (unit_price >= 0),
  unit_cost numeric(16,2) not null default 0,
  discount numeric(16,2) not null default 0,
  line_total numeric(16,2) not null
);
create index on sale_items(sale_id);

create table purchases (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  purchase_no text not null,
  supplier_id uuid references suppliers(id),
  purchase_date date not null default current_date,
  total numeric(16,2) not null default 0,
  account_id uuid references accounts(id),
  amount_paid numeric(16,2) not null default 0,
  payment_status pay_status not null default 'unpaid',
  due_date date,
  status doc_status not null default 'completed',
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (business_id, purchase_no)
);
create index on purchases(business_id, purchase_date desc);

create table purchase_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  purchase_id uuid not null references purchases(id) on delete restrict,
  product_id uuid not null references products(id),
  qty integer not null check (qty > 0),
  unit_cost numeric(16,2) not null check (unit_cost >= 0),
  line_total numeric(16,2) not null
);
create index on purchase_items(purchase_id);

-- ---------- KARYAWAN, ABSENSI, GAJI ----------
create table employees (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  user_id uuid unique references profiles(id) on delete set null,
  full_name text not null,
  phone text,
  address text,
  position text,
  start_date date,
  employment_status text not null default 'aktif' check (employment_status in ('aktif','nonaktif','resign')),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on employees(business_id);

-- Gaji dipisah agar Admin tidak bisa membaca (hanya Owner)
create table employee_compensation (
  employee_id uuid primary key references employees(id) on delete cascade,
  business_id uuid not null references businesses(id),
  base_salary numeric(16,2) not null default 0 check (base_salary >= 0),
  updated_at timestamptz not null default now()
);

create table employee_documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  employee_id uuid not null references employees(id) on delete cascade,
  doc_type text not null,
  file_path text not null,
  created_at timestamptz not null default now()
);

create table attendance (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  employee_id uuid not null references employees(id),
  work_date date not null,
  status att_status not null,
  check_in timestamptz,
  check_out timestamptz,
  late_minutes int not null default 0,
  lat double precision,
  lng double precision,
  photo_path text,
  note text,
  created_at timestamptz not null default now(),
  unique (employee_id, work_date)
);
create index on attendance(business_id, work_date);

create table payroll (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  employee_id uuid not null references employees(id),
  period date not null,                       -- tanggal 1 bulan terkait
  base_salary numeric(16,2) not null,
  total_additions numeric(16,2) not null default 0,
  total_deductions numeric(16,2) not null default 0,
  net_salary numeric(16,2) not null,
  status payroll_status not null default 'draft',
  approved_by uuid,
  paid_at timestamptz,
  paid_account_id uuid references accounts(id),
  created_at timestamptz not null default now(),
  unique (employee_id, period)
);

create table payroll_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  payroll_id uuid not null references payroll(id) on delete cascade,
  item_type pitem_type not null,
  description text,
  amount numeric(16,2) not null check (amount > 0),
  approved_by uuid,
  -- potongan/kasbon/pinjaman wajib disetujui Owner secara eksplisit
  check (item_type not in ('deduction','kasbon','loan') or approved_by is not null)
);
create index on payroll_items(payroll_id);

-- ---------- NOTIFIKASI & AUDIT ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications(user_id, read_at, created_at desc);

create table audit_logs (
  id bigint generated always as identity primary key,
  business_id uuid,
  actor_id uuid,
  table_name text not null,
  record_id uuid,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index on audit_logs(business_id, created_at desc);

-- =====================================================================
-- FUNGSI PEMBANTU HAK AKSES (dipakai oleh RLS)
-- =====================================================================
create function has_role(b uuid, roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from business_members
                 where business_id = b and user_id = auth.uid()
                   and status = 'active' and role = any(roles));
$$;
create function is_owner(b uuid) returns boolean language sql stable security definer set search_path = public as
$$ select has_role(b, array['owner']::app_role[]); $$;
create function is_staff(b uuid) returns boolean language sql stable security definer set search_path = public as
$$ select has_role(b, array['owner','admin']::app_role[]); $$;
create function is_active_member(b uuid) returns boolean language sql stable security definer set search_path = public as
$$ select has_role(b, array['owner','admin','karyawan']::app_role[]); $$;
create function my_employee_id(b uuid) returns uuid language sql stable security definer set search_path = public as
$$ select id from employees where business_id = b and user_id = auth.uid() limit 1; $$;

create function notify_staff(b uuid, t text, p_title text, p_body text, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into notifications(business_id, user_id, type, title, body, link)
  select b, user_id, t, p_title, p_body, p_link
  from business_members
  where business_id = b and status = 'active' and role in ('owner','admin');
end $$;

-- =====================================================================
-- TRIGGER UMUM
-- =====================================================================
create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger t_upd before update on businesses for each row execute function set_updated_at();
create trigger t_upd before update on profiles   for each row execute function set_updated_at();
create trigger t_upd before update on products   for each row execute function set_updated_at();
create trigger t_upd before update on employees  for each row execute function set_updated_at();

-- Tabel yang tidak boleh diubah/dihapus sama sekali
create function block_mutation() returns trigger language plpgsql as $$
begin raise exception 'Tabel % bersifat append-only', tg_table_name; end $$;
create trigger t_immutable before update or delete on stock_movements for each row execute function block_mutation();
create trigger t_immutable before update or delete on audit_logs      for each row execute function block_mutation();

-- Audit log generik
create function audit_row() returns trigger language plpgsql security definer set search_path = public as $$
declare rec jsonb;
begin
  rec := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  insert into audit_logs(business_id, actor_id, table_name, record_id, action, old_data, new_data)
  values (
    coalesce(rec->>'business_id', case when tg_table_name = 'businesses' then rec->>'id' end)::uuid,
    auth.uid(), tg_table_name,
    coalesce(rec->>'id', rec->>'employee_id')::uuid, tg_op,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;

do $$
declare t text;
begin
  foreach t in array array['businesses','business_members','products','accounts','financial_transactions',
    'sales','purchases','employees','employee_compensation','payroll','payroll_items','customers','suppliers']
  loop
    execute format('create trigger t_audit after insert or update or delete on public.%I
                    for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------- Keamanan role / keanggotaan ----------
create function guard_member_changes() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- service role / SQL editor (bootstrap)
  if tg_op = 'INSERT' then raise exception 'Keanggotaan hanya dibuat oleh sistem'; end if;
  if not is_owner(old.business_id) then raise exception 'Hanya Owner yang dapat mengubah anggota'; end if;
  if new.role = 'owner' and old.role <> 'owner' then
    raise exception 'Role Owner tidak dapat diberikan lewat aplikasi';
  end if;
  if old.role = 'owner' and (new.role <> old.role or new.status <> old.status) then
    raise exception 'Role/status Owner tidak dapat diubah lewat aplikasi';
  end if;
  new.business_id := old.business_id; new.user_id := old.user_id;
  if new.status = 'active' and old.status <> 'active' then
    new.approved_by := auth.uid(); new.approved_at := now();
  end if;
  return new;
end $$;
create trigger t_guard before insert or update on business_members for each row execute function guard_member_changes();

-- Stok tidak boleh diubah langsung, hanya lewat stock_movements
create function guard_product_stock() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op = 'INSERT' then new.stock := 0;
    elsif new.stock is distinct from old.stock then
      raise exception 'Stok hanya dapat berubah melalui pergerakan stok';
    end if;
  end if;
  return new;
end $$;
create trigger t_guard before insert or update on products for each row execute function guard_product_stock();

-- Transaksi keuangan: tidak boleh dihapus, nominal tidak boleh diubah, hanya Owner boleh void
create function guard_financial_tx() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Transaksi keuangan tidak boleh dihapus. Gunakan void.';
  end if;
  if (new.amount, new.account_id, new.type, new.trx_date, new.business_id)
     is distinct from (old.amount, old.account_id, old.type, old.trx_date, old.business_id) then
    raise exception 'Nominal, akun, tipe, dan tanggal tidak dapat diubah. Void lalu buat transaksi baru.';
  end if;
  if new.voided_at is distinct from old.voided_at then
    if old.voided_at is not null then raise exception 'Transaksi sudah di-void'; end if;
    if auth.uid() is not null and not is_owner(old.business_id) then
      raise exception 'Hanya Owner yang dapat void transaksi';
    end if;
    new.voided_by := auth.uid();
  end if;
  return new;
end $$;
create trigger t_guard before update or delete on financial_transactions for each row execute function guard_financial_tx();

-- Gaji berstatus 'paid' hanya lewat fungsi pay_payroll
create function guard_payroll() returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    if new.status = 'paid' and old.status <> 'paid' then
      raise exception 'Gunakan fungsi pay_payroll untuk membayar gaji';
    end if;
    if old.status <> 'draft' and (new.base_salary, new.net_salary) is distinct from (old.base_salary, old.net_salary) then
      raise exception 'Gaji yang sudah disetujui tidak dapat diubah';
    end if;
  end if;
  return new;
end $$;
create trigger t_guard before update on payroll for each row execute function guard_payroll();

-- ---------- Stok otomatis + notifikasi ----------
create function apply_stock_movement() returns trigger language plpgsql security definer set search_path = public as $$
declare v_stock int; v_name text; v_min int;
begin
  update products set stock = stock + new.qty_change
   where id = new.product_id and business_id = new.business_id
   returning stock, name, min_stock into v_stock, v_name, v_min;
  if not found then raise exception 'Produk tidak ditemukan'; end if;
  new.stock_after := v_stock;
  if v_stock <= 0 then
    perform notify_staff(new.business_id, 'stok_habis', 'Stok habis', v_name || ' sudah habis', '/stok');
  elsif v_stock <= v_min then
    perform notify_staff(new.business_id, 'stok_menipis', 'Stok menipis', v_name || ' tersisa ' || v_stock, '/stok');
  end if;
  if new.movement_type in ('damaged','lost','expired') then
    perform notify_staff(new.business_id, 'barang_rusak', 'Barang ' || new.movement_type::text,
                         v_name || ' (' || abs(new.qty_change) || ')', '/stok');
  end if;
  return new;
end $$;
create trigger t_apply before insert on stock_movements for each row execute function apply_stock_movement();

-- Hitung ulang total gaji saat item berubah
create function recalc_payroll() returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.payroll_id, old.payroll_id); st payroll_status; a numeric; d numeric;
begin
  select status into st from payroll where id = pid;
  if st <> 'draft' then raise exception 'Slip gaji sudah disetujui/dibayar, item tidak dapat diubah'; end if;
  select coalesce(sum(amount) filter (where item_type in ('allowance','bonus','overtime')), 0),
         coalesce(sum(amount) filter (where item_type in ('deduction','kasbon','loan')), 0)
    into a, d from payroll_items where payroll_id = pid;
  update payroll set total_additions = a, total_deductions = d, net_salary = base_salary + a - d where id = pid;
  return null;
end $$;
create trigger t_recalc after insert or update or delete on payroll_items for each row execute function recalc_payroll();

-- =====================================================================
-- REGISTRASI: user baru -> profil + keanggotaan 'karyawan' status 'pending'
-- Role TIDAK pernah diambil dari input pengguna.
-- =====================================================================
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare b uuid; v_name text;
begin
  v_name := coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1));
  insert into profiles(id, full_name, phone) values (new.id, v_name, new.raw_user_meta_data->>'phone');
  select id into b from businesses order by created_at limit 1;
  if b is not null then
    insert into business_members(business_id, user_id, role, status) values (b, new.id, 'karyawan', 'pending');
    insert into registrations(business_id, user_id, full_name, email, phone)
      values (b, new.id, v_name, new.email, new.raw_user_meta_data->>'phone');
    perform notify_staff(b, 'pendaftaran', 'Pendaftaran Akun Baru UsahaKu',
                         v_name || ' (' || new.email || ') mendaftar dan menunggu persetujuan', '/pengguna');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- =====================================================================
-- BOOTSTRAP OWNER PERTAMA (jalankan manual di SQL Editor, bukan dari aplikasi)
-- Langkah: 1) daftar & verifikasi email lewat aplikasi, 2) jalankan:
--   select bootstrap_first_owner('email@anda.com', 'Nama Usaha Anda');
-- =====================================================================
create function seed_business_defaults(b uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into accounts(business_id, name, type) values (b,'Kas Tunai','cash'), (b,'Rekening Bank','bank');
  insert into transaction_categories(business_id, name, kind) values
    (b,'Penjualan','income'), (b,'Modal','income'), (b,'Pendapatan Lain','income'),
    (b,'Operasional','expense'), (b,'Listrik & Air','expense'), (b,'Sewa','expense'),
    (b,'Transportasi','expense'), (b,'Gaji','expense'), (b,'Pembelian Stok','expense'), (b,'Lain-lain','expense');
end $$;

create function bootstrap_first_owner(p_email text, p_business_name text) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid; v_biz uuid; v_confirmed timestamptz;
begin
  if exists (select 1 from business_members where role = 'owner') then
    raise exception 'Owner sudah ada. Bootstrap hanya dapat dijalankan sekali.';
  end if;
  select id, email_confirmed_at into v_user, v_confirmed from auth.users where lower(email) = lower(p_email);
  if v_user is null then raise exception 'Akun belum terdaftar. Daftar dulu lewat halaman registrasi.'; end if;
  if v_confirmed is null then raise exception 'Email belum diverifikasi.'; end if;
  select id into v_biz from businesses order by created_at limit 1;
  if v_biz is null then
    insert into businesses(name, owner_name, email)
      values (p_business_name, (select full_name from profiles where id = v_user), p_email) returning id into v_biz;
    perform seed_business_defaults(v_biz);
  end if;
  insert into business_members(business_id, user_id, role, status, approved_at)
    values (v_biz, v_user, 'owner', 'active', now())
  on conflict (business_id, user_id) do update set role = 'owner', status = 'active', approved_at = now();
  insert into employees(business_id, user_id, full_name)
    select v_biz, v_user, full_name from profiles where id = v_user on conflict (user_id) do nothing;
  return v_biz;
end $$;

-- =====================================================================
-- TRANSAKSI ATOMIK (stok + keuangan konsisten, baris produk dikunci)
-- =====================================================================
create function create_sale(p_business uuid, p_customer uuid, p_method pay_method, p_account uuid,
                            p_discount numeric, p_paid numeric, p_items jsonb, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_sale uuid; v_seq bigint; v_no text; it jsonb; prod record;
  v_qty int; v_price numeric; v_line numeric; v_sub numeric := 0; v_total numeric; v_paid numeric; v_st pay_status;
begin
  if not is_staff(p_business) then raise exception 'Tidak berwenang'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Keranjang kosong'; end if;
  if p_account is not null and not exists (select 1 from accounts where id = p_account and business_id = p_business)
    then raise exception 'Akun tidak valid'; end if;
  if p_customer is not null and not exists (select 1 from customers where id = p_customer and business_id = p_business)
    then raise exception 'Pelanggan tidak valid'; end if;

  update businesses set invoice_seq = invoice_seq + 1 where id = p_business returning invoice_seq into v_seq;
  v_no := 'INV-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMM') || '-' || lpad(v_seq::text, 5, '0');

  insert into sales(business_id, invoice_no, customer_id, payment_method, account_id, note)
    values (p_business, v_no, p_customer, p_method, p_account, p_note) returning id into v_sale;

  for it in select value from jsonb_array_elements(p_items) loop
    v_qty := (it->>'qty')::int;
    if v_qty is null or v_qty <= 0 then raise exception 'Jumlah barang tidak valid'; end if;
    select * into prod from products
     where id = (it->>'product_id')::uuid and business_id = p_business and is_active for update;
    if not found then raise exception 'Produk tidak ditemukan'; end if;
    if prod.stock < v_qty then raise exception 'Stok % tidak cukup (tersisa %)', prod.name, prod.stock; end if;
    v_price := coalesce((it->>'unit_price')::numeric, prod.sell_price);
    v_line  := v_price * v_qty - coalesce((it->>'discount')::numeric, 0);
    if v_line < 0 then raise exception 'Diskon melebihi harga'; end if;
    insert into sale_items(business_id, sale_id, product_id, qty, unit_price, unit_cost, discount, line_total)
      values (p_business, v_sale, prod.id, v_qty, v_price, prod.cost_price, coalesce((it->>'discount')::numeric, 0), v_line);
    insert into stock_movements(business_id, product_id, movement_type, qty_change, unit_cost, ref_type, ref_id)
      values (p_business, prod.id, 'sale_out', -v_qty, prod.cost_price, 'sale', v_sale);
    v_sub := v_sub + v_line;
  end loop;

  v_total := greatest(v_sub - coalesce(p_discount, 0), 0);
  v_paid  := least(coalesce(p_paid, v_total), v_total);
  v_st    := case when v_paid >= v_total then 'paid' when v_paid > 0 then 'partial' else 'unpaid' end;
  if v_paid > 0 then
    if p_account is null then raise exception 'Akun penerima pembayaran wajib diisi'; end if;
    insert into financial_transactions(business_id, account_id, type, amount, description, ref_type, ref_id)
      values (p_business, p_account, 'income', v_paid, 'Penjualan ' || v_no, 'sale', v_sale);
  end if;
  update sales set subtotal = v_sub, discount = coalesce(p_discount, 0), total = v_total,
         amount_paid = v_paid, payment_status = v_st where id = v_sale;
  perform notify_staff(p_business, 'transaksi_baru', 'Transaksi baru', v_no || ' - Rp ' || v_total, '/penjualan');
  return v_sale;
end $$;

create function create_purchase(p_business uuid, p_supplier uuid, p_account uuid, p_paid numeric,
                                p_due date, p_items jsonb, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_seq bigint; v_no text; it jsonb; prod record; v_qty int; v_cost numeric;
  v_total numeric := 0; v_paid numeric; v_st pay_status;
begin
  if not is_staff(p_business) then raise exception 'Tidak berwenang'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Daftar barang kosong'; end if;
  if p_account is not null and not exists (select 1 from accounts where id = p_account and business_id = p_business)
    then raise exception 'Akun tidak valid'; end if;
  update businesses set invoice_seq = invoice_seq + 1 where id = p_business returning invoice_seq into v_seq;
  v_no := 'PO-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMM') || '-' || lpad(v_seq::text, 5, '0');
  insert into purchases(business_id, purchase_no, supplier_id, account_id, due_date, note)
    values (p_business, v_no, p_supplier, p_account, p_due, p_note) returning id into v_id;

  for it in select value from jsonb_array_elements(p_items) loop
    v_qty := (it->>'qty')::int; v_cost := (it->>'unit_cost')::numeric;
    if v_qty is null or v_qty <= 0 or v_cost is null or v_cost < 0 then raise exception 'Data barang tidak valid'; end if;
    select * into prod from products where id = (it->>'product_id')::uuid and business_id = p_business for update;
    if not found then raise exception 'Produk tidak ditemukan'; end if;
    insert into purchase_items(business_id, purchase_id, product_id, qty, unit_cost, line_total)
      values (p_business, v_id, prod.id, v_qty, v_cost, v_qty * v_cost);
    insert into stock_movements(business_id, product_id, movement_type, qty_change, unit_cost, ref_type, ref_id)
      values (p_business, prod.id, 'purchase_in', v_qty, v_cost, 'purchase', v_id);
    update products set cost_price = v_cost where id = prod.id;   -- harga modal terakhir
    v_total := v_total + v_qty * v_cost;
  end loop;

  v_paid := least(coalesce(p_paid, v_total), v_total);
  v_st := case when v_paid >= v_total then 'paid' when v_paid > 0 then 'partial' else 'unpaid' end;
  if v_paid > 0 then
    if p_account is null then raise exception 'Akun pembayaran wajib diisi'; end if;
    insert into financial_transactions(business_id, account_id, type, amount, description, ref_type, ref_id)
      values (p_business, p_account, 'expense', v_paid, 'Pembelian ' || v_no, 'purchase', v_id);
  end if;
  update purchases set total = v_total, amount_paid = v_paid, payment_status = v_st where id = v_id;
  return v_id;
end $$;

-- Pelunasan piutang penjualan / utang pembelian
create function record_payment(p_kind text, p_id uuid, p_account uuid, p_amount numeric)
returns void language plpgsql security definer set search_path = public as $$
declare biz uuid; tot numeric; paid numeric; label text;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal tidak valid'; end if;
  if p_kind = 'sale' then
    select business_id, total, amount_paid, invoice_no into biz, tot, paid, label from sales where id = p_id and status = 'completed' for update;
  elsif p_kind = 'purchase' then
    select business_id, total, amount_paid, purchase_no into biz, tot, paid, label from purchases where id = p_id and status = 'completed' for update;
  else raise exception 'Jenis tidak valid'; end if;
  if biz is null then raise exception 'Dokumen tidak ditemukan'; end if;
  if not is_staff(biz) then raise exception 'Tidak berwenang'; end if;
  if not exists (select 1 from accounts where id = p_account and business_id = biz) then raise exception 'Akun tidak valid'; end if;
  if paid + p_amount > tot then raise exception 'Pembayaran melebihi sisa tagihan'; end if;
  insert into financial_transactions(business_id, account_id, type, amount, description, ref_type, ref_id)
    values (biz, p_account, case when p_kind = 'sale' then 'income' else 'expense' end, p_amount,
            'Pelunasan ' || label, p_kind, p_id);
  if p_kind = 'sale' then
    update sales set amount_paid = paid + p_amount,
      payment_status = case when paid + p_amount >= tot then 'paid' else 'partial' end where id = p_id;
  else
    update purchases set amount_paid = paid + p_amount,
      payment_status = case when paid + p_amount >= tot then 'paid' else 'partial' end where id = p_id;
  end if;
end $$;

-- Retur penjualan (penuh): stok kembali, uang dikembalikan jika sudah dibayar
create function return_sale(p_sale uuid, p_reason text, p_refund_account uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare s record; i record;
begin
  select * into s from sales where id = p_sale for update;
  if not found then raise exception 'Penjualan tidak ditemukan'; end if;
  if not is_staff(s.business_id) then raise exception 'Tidak berwenang'; end if;
  if s.status <> 'completed' then raise exception 'Penjualan sudah diretur/void'; end if;
  for i in select * from sale_items where sale_id = p_sale loop
    insert into stock_movements(business_id, product_id, movement_type, qty_change, unit_cost, ref_type, ref_id, note)
      values (s.business_id, i.product_id, 'sale_return_in', i.qty, i.unit_cost, 'sale_return', p_sale, p_reason);
  end loop;
  if s.amount_paid > 0 then
    if p_refund_account is null then raise exception 'Akun pengembalian dana wajib diisi'; end if;
    insert into financial_transactions(business_id, account_id, type, amount, description, ref_type, ref_id)
      values (s.business_id, p_refund_account, 'expense', s.amount_paid, 'Retur ' || s.invoice_no, 'sale_return', p_sale);
  end if;
  update sales set status = 'returned', return_reason = p_reason where id = p_sale;
end $$;

create function transfer_balance(p_business uuid, p_from uuid, p_to uuid, p_amount numeric, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare g uuid := gen_random_uuid(); bal numeric;
begin
  if not is_staff(p_business) then raise exception 'Tidak berwenang'; end if;
  if p_from = p_to then raise exception 'Akun asal dan tujuan harus berbeda'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Nominal tidak valid'; end if;
  if (select count(*) from accounts where id in (p_from, p_to) and business_id = p_business) <> 2
    then raise exception 'Akun tidak valid'; end if;
  select balance into bal from v_account_balances where id = p_from;
  if bal < p_amount then raise exception 'Saldo akun asal tidak cukup'; end if;
  insert into financial_transactions(business_id, account_id, type, amount, description, ref_type, transfer_group)
    values (p_business, p_from, 'transfer_out', p_amount, coalesce(p_note, 'Pemindahan saldo'), 'transfer', g),
           (p_business, p_to,   'transfer_in',  p_amount, coalesce(p_note, 'Pemindahan saldo'), 'transfer', g);
end $$;

-- Penggajian: tidak ada potongan otomatis; potongan harus diinput & disetujui Owner
create function generate_payroll(p_business uuid, p_period date) returns int
language plpgsql security definer set search_path = public as $$
declare n int; v_period date := date_trunc('month', p_period)::date;
begin
  if not is_owner(p_business) then raise exception 'Hanya Owner'; end if;
  insert into payroll(business_id, employee_id, period, base_salary, net_salary)
  select e.business_id, e.id, v_period, c.base_salary, c.base_salary
    from employees e join employee_compensation c on c.employee_id = e.id
   where e.business_id = p_business and e.employment_status = 'aktif'
  on conflict (employee_id, period) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create function pay_payroll(p_payroll uuid, p_account uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  select * into p from payroll where id = p_payroll for update;
  if not found then raise exception 'Slip gaji tidak ditemukan'; end if;
  if not is_owner(p.business_id) then raise exception 'Hanya Owner'; end if;
  if p.status <> 'approved' then raise exception 'Slip gaji harus disetujui terlebih dahulu'; end if;
  if not exists (select 1 from accounts where id = p_account and business_id = p.business_id) then raise exception 'Akun tidak valid'; end if;
  insert into financial_transactions(business_id, account_id, type, amount, description, ref_type, ref_id)
    values (p.business_id, p_account, 'expense', p.net_salary, 'Gaji ' || to_char(p.period, 'YYYY-MM'), 'payroll', p.id);
  update payroll set status = 'paid', paid_at = now(), paid_account_id = p_account where id = p_payroll;
end $$;

-- Absensi: waktu server (anti-manipulasi jam perangkat)
create function check_in(p_lat double precision default null, p_lng double precision default null, p_photo text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare e record; b record; v_local timestamp; v_late int; v_id uuid;
begin
  select * into e from employees where user_id = auth.uid() and employment_status = 'aktif' limit 1;
  if not found then raise exception 'Akun Anda belum terhubung ke data karyawan'; end if;
  if not is_active_member(e.business_id) then raise exception 'Akun belum aktif'; end if;
  select * into b from businesses where id = e.business_id;
  v_local := now() at time zone b.timezone;
  v_late := greatest(0, floor(extract(epoch from (v_local::time - b.work_start)) / 60)::int - b.late_tolerance_min);
  begin
    insert into attendance(business_id, employee_id, work_date, status, check_in, late_minutes, lat, lng, photo_path)
      values (e.business_id, e.id, v_local::date, case when v_late > 0 then 'terlambat' else 'hadir' end::att_status,
              now(), v_late, p_lat, p_lng, p_photo) returning id into v_id;
  exception when unique_violation then
    raise exception 'Anda sudah tercatat absen hari ini';
  end;
  if v_late > 0 then
    perform notify_staff(e.business_id, 'terlambat', 'Karyawan terlambat', e.full_name || ' terlambat ' || v_late || ' menit', '/absensi');
  end if;
  return v_id;
end $$;

create function check_out() returns void language plpgsql security definer set search_path = public as $$
declare e record; b record;
begin
  select * into e from employees where user_id = auth.uid() limit 1;
  if not found then raise exception 'Akun Anda belum terhubung ke data karyawan'; end if;
  select * into b from businesses where id = e.business_id;
  update attendance set check_out = now()
   where employee_id = e.id and work_date = (now() at time zone b.timezone)::date
     and check_in is not null and check_out is null;
  if not found then raise exception 'Belum absen masuk atau sudah absen pulang'; end if;
end $$;

-- =====================================================================
-- VIEW
-- =====================================================================
create view v_account_balances with (security_invoker = true) as
select a.id, a.business_id, a.name, a.type,
       a.opening_balance + coalesce(sum(case when t.type in ('income','capital','transfer_in') then t.amount else -t.amount end), 0) as balance
from accounts a
left join financial_transactions t on t.account_id = a.id and t.voided_at is null
group by a.id;

create view v_low_stock with (security_invoker = true) as
select * from products where is_active and stock <= min_stock;

create view v_receivables with (security_invoker = true) as
select s.id, s.business_id, s.invoice_no, c.name as customer, s.total, s.amount_paid, s.total - s.amount_paid as outstanding, s.due_date
from sales s left join customers c on c.id = s.customer_id
where s.status = 'completed' and s.payment_status <> 'paid';

create view v_payables with (security_invoker = true) as
select p.id, p.business_id, p.purchase_no, sp.name as supplier, p.total, p.amount_paid, p.total - p.amount_paid as outstanding, p.due_date
from purchases p left join suppliers sp on sp.id = p.supplier_id
where p.status = 'completed' and p.payment_status <> 'paid';

-- Info usaha yang aman untuk semua anggota aktif (tanpa NPWP/rekening)
create view business_public as
select id, name, logo_path, address, phone, email, description
from businesses where is_active_member(id);

-- Ringkasan dashboard (Owner/Admin). Laba bersih = penjualan - HPP - biaya operasional
-- (biaya operasional = pengeluaran selain pembelian stok dan retur).
create function dashboard_summary(p_business uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb; v_in numeric; v_out numeric; v_rev numeric; v_cogs numeric; v_opex numeric;
begin
  if not is_staff(p_business) then raise exception 'Tidak berwenang'; end if;
  select coalesce(sum(amount) filter (where type = 'income'), 0),
         coalesce(sum(amount) filter (where type = 'expense'), 0),
         coalesce(sum(amount) filter (where type = 'expense' and coalesce(ref_type,'') not in ('purchase','sale_return')), 0)
    into v_in, v_out, v_opex
    from financial_transactions
   where business_id = p_business and voided_at is null and trx_date between p_from and p_to;
  select coalesce(sum(total), 0) into v_rev from sales
   where business_id = p_business and status = 'completed' and sale_date::date between p_from and p_to;
  select coalesce(sum(i.unit_cost * i.qty), 0) into v_cogs from sale_items i join sales s on s.id = i.sale_id
   where s.business_id = p_business and s.status = 'completed' and s.sale_date::date between p_from and p_to;
  r := jsonb_build_object(
    'total_income', v_in, 'total_expense', v_out,
    'net_profit', v_rev - v_cogs - v_opex,
    'cash_balance', (select coalesce(sum(balance),0) from v_account_balances where business_id = p_business and type = 'cash'),
    'bank_balance', (select coalesce(sum(balance),0) from v_account_balances where business_id = p_business and type <> 'cash'),
    'total_sales', v_rev,
    'total_purchases', (select coalesce(sum(total),0) from purchases where business_id = p_business and status = 'completed' and purchase_date between p_from and p_to),
    'total_stock', (select coalesce(sum(stock),0) from products where business_id = p_business and is_active),
    'inventory_value', (select coalesce(sum(stock * cost_price),0) from products where business_id = p_business and is_active),
    'employee_count', (select count(*) from employees where business_id = p_business and employment_status = 'aktif'),
    'present_today', (select count(*) from attendance where business_id = p_business and status in ('hadir','terlambat')
                       and work_date = (now() at time zone (select timezone from businesses where id = p_business))::date),
    'payroll_liability', (select coalesce(sum(net_salary),0) from payroll where business_id = p_business and status = 'approved'),
    'low_stock_count', (select count(*) from products where business_id = p_business and is_active and stock <= min_stock));
  return r;
end $$;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table businesses enable row level security;
create policy biz_owner_select on businesses for select to authenticated using (is_owner(id));
create policy biz_owner_update on businesses for update to authenticated using (is_owner(id)) with check (is_owner(id));

alter table profiles enable row level security;
create policy prof_select on profiles for select to authenticated using (
  id = auth.uid() or exists (select 1 from business_members m where m.user_id = profiles.id and is_staff(m.business_id)));
create policy prof_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

alter table business_members enable row level security;
create policy mem_select on business_members for select to authenticated using (user_id = auth.uid() or is_staff(business_id));
create policy mem_owner_update on business_members for update to authenticated using (is_owner(business_id)) with check (is_owner(business_id));

alter table registrations enable row level security;
create policy reg_owner_select on registrations for select to authenticated using (is_owner(business_id));

-- Tabel master: Owner & Admin baca/tulis, hanya Owner hapus
do $$
declare t text;
begin
  foreach t in array array['product_categories','products','suppliers','customers','transaction_categories','employees','employee_documents']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_staff(business_id))', t||'_sel', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_staff(business_id))', t||'_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_staff(business_id)) with check (public.is_staff(business_id))', t||'_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_owner(business_id))', t||'_del', t);
  end loop;
  -- Tabel yang ditulis lewat fungsi: staf hanya boleh membaca
  foreach t in array array['sales','sale_items','purchases','purchase_items','stock_movements','financial_transactions','attendance']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_staff(business_id))', t||'_sel', t);
  end loop;
end $$;

create policy employees_self_select on employees for select to authenticated using (user_id = auth.uid());

alter table accounts enable row level security;
create policy acc_sel on accounts for select to authenticated using (is_staff(business_id));
create policy acc_ins on accounts for insert to authenticated with check (is_owner(business_id));
create policy acc_upd on accounts for update to authenticated using (is_owner(business_id)) with check (is_owner(business_id));

-- Penyesuaian stok manual (opname, rusak, hilang, kedaluwarsa)
create policy sm_ins on stock_movements for insert to authenticated with check (
  is_staff(business_id) and created_by = auth.uid()
  and movement_type in ('adjustment_in','adjustment_out','damaged','lost','expired','opname'));

-- Transaksi manual (pemasukan/pengeluaran/modal); transfer & transaksi sistem lewat fungsi
create policy ft_ins on financial_transactions for insert to authenticated with check (
  is_staff(business_id) and created_by = auth.uid() and ref_type is null and type in ('income','expense','capital')
  and exists (select 1 from accounts a where a.id = account_id and a.business_id = financial_transactions.business_id));
create policy ft_upd on financial_transactions for update to authenticated
  using (is_staff(business_id)) with check (is_staff(business_id));

-- Absensi
create policy att_self_select on attendance for select to authenticated using (employee_id = my_employee_id(business_id));
create policy att_staff_ins on attendance for insert to authenticated with check (
  is_staff(business_id) and status in ('izin','sakit','cuti','alfa'));
create policy att_staff_upd on attendance for update to authenticated using (is_staff(business_id)) with check (is_staff(business_id));

-- Gaji: hanya Owner; karyawan hanya slip miliknya yang sudah disetujui
alter table employee_compensation enable row level security;
create policy comp_owner on employee_compensation for all to authenticated using (is_owner(business_id)) with check (is_owner(business_id));

alter table payroll enable row level security;
create policy pay_owner on payroll for all to authenticated using (is_owner(business_id)) with check (is_owner(business_id));
create policy pay_self on payroll for select to authenticated using (
  employee_id = my_employee_id(business_id) and status in ('approved','paid'));

alter table payroll_items enable row level security;
create policy pitem_owner on payroll_items for all to authenticated using (is_owner(business_id)) with check (is_owner(business_id));
create policy pitem_self on payroll_items for select to authenticated using (exists (
  select 1 from payroll p where p.id = payroll_id and p.employee_id = my_employee_id(p.business_id) and p.status in ('approved','paid')));

alter table notifications enable row level security;
create policy notif_sel on notifications for select to authenticated using (user_id = auth.uid());
create policy notif_upd on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table audit_logs enable row level security;
create policy audit_owner on audit_logs for select to authenticated using (is_owner(business_id));

-- =====================================================================
-- HAK AKSES TINGKAT TABEL & FUNGSI
-- =====================================================================
revoke all on all tables in schema public from anon;
revoke insert, update, delete on audit_logs from authenticated;
revoke update on notifications from authenticated;
grant update (read_at) on notifications to authenticated;
revoke update (invoice_seq) on businesses from authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function has_role(uuid, app_role[]), is_owner(uuid), is_staff(uuid), is_active_member(uuid), my_employee_id(uuid) to authenticated;
grant execute on function create_sale(uuid,uuid,pay_method,uuid,numeric,numeric,jsonb,text),
                          create_purchase(uuid,uuid,uuid,numeric,date,jsonb,text),
                          record_payment(text,uuid,uuid,numeric), return_sale(uuid,text,uuid),
                          transfer_balance(uuid,uuid,uuid,numeric,text),
                          generate_payroll(uuid,date), pay_payroll(uuid,uuid),
                          check_in(double precision,double precision,text), check_out(),
                          dashboard_summary(uuid,date,date) to authenticated;
grant select on business_public to authenticated;
-- bootstrap_first_owner & seed_business_defaults TIDAK diberi akses: hanya via SQL Editor.

-- =====================================================================
-- STORAGE (bucket privat; struktur path: <business_id>/... atau <user_id>/...)
-- =====================================================================
insert into storage.buckets (id, name, public) values
  ('avatars','avatars',false), ('business-logos','business-logos',false), ('product-photos','product-photos',false),
  ('employee-docs','employee-docs',false), ('attendance-photos','attendance-photos',false)
on conflict (id) do nothing;

create policy avatars_rw on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy logos_read on storage.objects for select to authenticated
  using (bucket_id = 'business-logos' and is_active_member(((storage.foldername(name))[1])::uuid));
create policy logos_write on storage.objects for all to authenticated
  using (bucket_id = 'business-logos' and is_owner(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'business-logos' and is_owner(((storage.foldername(name))[1])::uuid));

create policy products_read on storage.objects for select to authenticated
  using (bucket_id = 'product-photos' and is_staff(((storage.foldername(name))[1])::uuid));
create policy products_write on storage.objects for all to authenticated
  using (bucket_id = 'product-photos' and is_staff(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'product-photos' and is_staff(((storage.foldername(name))[1])::uuid));

create policy empdocs_rw on storage.objects for all to authenticated
  using (bucket_id = 'employee-docs' and is_staff(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'employee-docs' and is_staff(((storage.foldername(name))[1])::uuid));

create policy attphoto_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'attendance-photos' and is_active_member(((storage.foldername(name))[1])::uuid)
              and (storage.foldername(name))[2] = auth.uid()::text);
create policy attphoto_sel on storage.objects for select to authenticated
  using (bucket_id = 'attendance-photos' and (is_staff(((storage.foldername(name))[1])::uuid)
         or (storage.foldername(name))[2] = auth.uid()::text));
