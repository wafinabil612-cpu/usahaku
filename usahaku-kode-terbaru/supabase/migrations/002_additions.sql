-- =====================================================================
-- UsahaKu - Tambahan skema (jalankan SETELAH schema.sql). BELUM DIUJI.
-- =====================================================================
alter table businesses add column if not exists payday int not null default 25 check (payday between 1 and 28);
alter table businesses add column if not exists receipt_footer text;

-- Info publik usaha ditambah nama pemilik (untuk tanda tangan dokumen)
create or replace view business_public as
select id, name, logo_path, address, phone, email, description, owner_name
from businesses where is_active_member(id);
grant select on business_public to authenticated;

-- Notifikasi sekali sehari per kejadian (hindari spam)
create function notify_once(b uuid, t text, p_title text, p_body text, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from notifications where business_id = b and type = t and title = p_title
                 and body is not distinct from p_body and created_at::date = current_date) then
    perform notify_staff(b, t, p_title, p_body, p_link);
  end if;
end $$;

create or replace function apply_stock_movement() returns trigger language plpgsql security definer set search_path = public as $$
declare v_stock int; v_name text; v_min int;
begin
  update products set stock = stock + new.qty_change
   where id = new.product_id and business_id = new.business_id
   returning stock, name, min_stock into v_stock, v_name, v_min;
  if not found then raise exception 'Produk tidak ditemukan'; end if;
  new.stock_after := v_stock;
  if v_stock <= 0 then
    perform notify_once(new.business_id, 'stok_habis', 'Stok habis', v_name || ' sudah habis', '/stok');
  elsif v_stock <= v_min then
    perform notify_once(new.business_id, 'stok_menipis', 'Stok menipis', v_name || ' tersisa ' || v_stock, '/stok');
  end if;
  if new.movement_type in ('damaged','lost','expired') then
    perform notify_staff(new.business_id, 'barang_rusak', 'Barang ' || new.movement_type::text,
                         v_name || ' (' || abs(new.qty_change) || ')', '/stok');
  end if;
  return new;
end $$;

-- Penyesuaian stok manual (menggantikan insert langsung)
drop policy if exists sm_ins on stock_movements;

create function adjust_stock(p_business uuid, p_product uuid, p_type move_type, p_qty int, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare cur int; delta int;
begin
  if not is_staff(p_business) then raise exception 'Tidak berwenang'; end if;
  if p_type not in ('adjustment_in','adjustment_out','damaged','lost','expired') then raise exception 'Jenis penyesuaian tidak valid'; end if;
  if p_qty is null or p_qty <= 0 then raise exception 'Jumlah harus lebih dari 0'; end if;
  select stock into cur from products where id = p_product and business_id = p_business for update;
  if not found then raise exception 'Produk tidak ditemukan'; end if;
  delta := case when p_type = 'adjustment_in' then p_qty else -p_qty end;
  if cur + delta < 0 then raise exception 'Stok tidak cukup (tersisa %)', cur; end if;
  insert into stock_movements(business_id, product_id, movement_type, qty_change, ref_type, note)
    values (p_business, p_product, p_type, delta, 'manual', p_note);
end $$;

create function stock_opname(p_business uuid, p_product uuid, p_counted int, p_note text default null)
returns int language plpgsql security definer set search_path = public as $$
declare cur int;
begin
  if not is_staff(p_business) then raise exception 'Tidak berwenang'; end if;
  if p_counted is null or p_counted < 0 then raise exception 'Jumlah hasil hitung tidak valid'; end if;
  select stock into cur from products where id = p_product and business_id = p_business for update;
  if not found then raise exception 'Produk tidak ditemukan'; end if;
  if p_counted = cur then return 0; end if;
  insert into stock_movements(business_id, product_id, movement_type, qty_change, ref_type, note)
    values (p_business, p_product, 'opname', p_counted - cur, 'opname', coalesce(p_note, 'Stok opname'));
  return p_counted - cur;
end $$;

create function set_attendance(p_employee uuid, p_date date, p_status att_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  select business_id into b from employees where id = p_employee;
  if b is null then raise exception 'Karyawan tidak ditemukan'; end if;
  if not is_staff(b) then raise exception 'Tidak berwenang'; end if;
  insert into attendance(business_id, employee_id, work_date, status, note)
    values (b, p_employee, p_date, p_status, p_note)
  on conflict (employee_id, work_date) do update set status = excluded.status, note = excluded.note;
end $$;

-- Retur pembelian (penuh)
create function return_purchase(p_purchase uuid, p_reason text, p_refund_account uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare s record; i record; cur int; pname text;
begin
  select * into s from purchases where id = p_purchase for update;
  if not found then raise exception 'Pembelian tidak ditemukan'; end if;
  if not is_staff(s.business_id) then raise exception 'Tidak berwenang'; end if;
  if s.status <> 'completed' then raise exception 'Pembelian sudah diretur/void'; end if;
  for i in select * from purchase_items where purchase_id = p_purchase loop
    select stock, name into cur, pname from products where id = i.product_id for update;
    if cur < i.qty then raise exception 'Stok % (%) kurang dari jumlah yang diretur', pname, cur; end if;
    insert into stock_movements(business_id, product_id, movement_type, qty_change, unit_cost, ref_type, ref_id, note)
      values (s.business_id, i.product_id, 'purchase_return_out', -i.qty, i.unit_cost, 'purchase_return', p_purchase, p_reason);
  end loop;
  if s.amount_paid > 0 then
    if p_refund_account is null then raise exception 'Akun penerima pengembalian dana wajib diisi'; end if;
    insert into financial_transactions(business_id, account_id, type, amount, description, ref_type, ref_id)
      values (s.business_id, p_refund_account, 'income', s.amount_paid, 'Retur ' || s.purchase_no, 'purchase_return', p_purchase);
  end if;
  update purchases set status = 'returned', note = trim(both ' | ' from coalesce(note,'') || ' | Retur: ' || p_reason) where id = p_purchase;
end $$;

-- Data grafik dashboard
create function dashboard_charts(p_business uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare daily jsonb; monthly jsonb;
begin
  if not is_staff(p_business) then raise exception 'Tidak berwenang'; end if;
  if p_to - p_from > 400 then raise exception 'Rentang terlalu panjang'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('tanggal', d, 'pemasukan', coalesce(i.v,0), 'pengeluaran', coalesce(e.v,0)) order by d), '[]'::jsonb)
    into daily
    from (select p_from + n as d from generate_series(0, p_to - p_from) n) g
    left join (select trx_date, sum(amount) v from financial_transactions
               where business_id = p_business and voided_at is null and type = 'income' group by 1) i on i.trx_date = g.d
    left join (select trx_date, sum(amount) v from financial_transactions
               where business_id = p_business and voided_at is null and type = 'expense' group by 1) e on e.trx_date = g.d;
  select coalesce(jsonb_agg(jsonb_build_object('bulan', to_char(m, 'YYYY-MM'), 'penjualan', coalesce(s.v,0)) order by m), '[]'::jsonb)
    into monthly
    from (select (date_trunc('month', current_date) - make_interval(months => n))::date as m from generate_series(0, 11) n) g
    left join (select date_trunc('month', sale_date)::date mo, sum(total) v from sales
               where business_id = p_business and status = 'completed' group by 1) s on s.mo = g.m;
  return jsonb_build_object('daily', daily, 'monthly', monthly);
end $$;

-- Pemeriksaan harian: jatuh tempo, pembayaran tertunda, jadwal gaji, karyawan tidak hadir
create function run_daily_checks() returns int language plpgsql security definer set search_path = public as $$
declare b record; r record; n int := 0; v_local timestamp;
begin
  for b in select * from businesses loop
    v_local := now() at time zone b.timezone;
    for r in select invoice_no, total - amount_paid as sisa, due_date from sales
             where business_id = b.id and status = 'completed' and payment_status <> 'paid' and due_date is not null and due_date <= current_date + 3 loop
      perform notify_once(b.id, 'tagihan_jatuh_tempo', 'Piutang jatuh tempo', r.invoice_no || ' sisa Rp ' || r.sisa || ' (jatuh tempo ' || r.due_date || ')', '/keuangan/utang-piutang'); n := n + 1;
    end loop;
    for r in select purchase_no, total - amount_paid as sisa, due_date from purchases
             where business_id = b.id and status = 'completed' and payment_status <> 'paid' and due_date is not null and due_date <= current_date + 3 loop
      perform notify_once(b.id, 'tagihan_jatuh_tempo', 'Utang jatuh tempo', r.purchase_no || ' sisa Rp ' || r.sisa || ' (jatuh tempo ' || r.due_date || ')', '/keuangan/utang-piutang'); n := n + 1;
    end loop;
    for r in select invoice_no as no, total - amount_paid as sisa from sales
             where business_id = b.id and status = 'completed' and payment_status <> 'paid' and due_date is null and created_at < now() - interval '7 days' loop
      perform notify_once(b.id, 'pembayaran_tertunda', 'Pembayaran tertunda', r.no || ' belum lunas, sisa Rp ' || r.sisa, '/keuangan/utang-piutang'); n := n + 1;
    end loop;
    if extract(day from v_local) between b.payday - 3 and b.payday
       and exists (select 1 from employees e where e.business_id = b.id and e.employment_status = 'aktif'
                   and not exists (select 1 from payroll p where p.employee_id = e.id
                                   and p.period = date_trunc('month', v_local)::date and p.status = 'paid')) then
      perform notify_once(b.id, 'jadwal_gaji', 'Jadwal penggajian', 'Penggajian bulan ' || to_char(v_local, 'YYYY-MM') || ' dijadwalkan tanggal ' || b.payday || ' dan belum selesai dibayar', '/gaji'); n := n + 1;
    end if;
    if extract(isodow from v_local) < 6 and v_local::time >= b.work_start + interval '2 hours' then
      for r in select e.full_name from employees e
               where e.business_id = b.id and e.employment_status = 'aktif' and e.user_id is not null
                 and not exists (select 1 from attendance a where a.employee_id = e.id and a.work_date = v_local::date) loop
        perform notify_once(b.id, 'tidak_hadir', 'Karyawan belum absen', r.full_name || ' belum absen hari ini (' || v_local::date || ')', '/absensi'); n := n + 1;
      end loop;
    end if;
  end loop;
  return n;
end $$;

-- Hak akses fungsi baru
revoke execute on function notify_once(uuid,text,text,text,text), run_daily_checks(),
  adjust_stock(uuid,uuid,move_type,int,text), stock_opname(uuid,uuid,int,text),
  set_attendance(uuid,date,att_status,text), return_purchase(uuid,text,uuid),
  dashboard_charts(uuid,date,date) from public, anon, authenticated;
grant execute on function adjust_stock(uuid,uuid,move_type,int,text), stock_opname(uuid,uuid,int,text),
  set_attendance(uuid,date,att_status,text), return_purchase(uuid,text,uuid),
  dashboard_charts(uuid,date,date) to authenticated;
-- run_daily_checks hanya untuk service role (dipanggil dari cron server)
