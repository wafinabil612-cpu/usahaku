import Link from "next/link";
import clsx from "clsx";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const PERIODS = { harian: "Hari ini", mingguan: "Minggu ini", bulanan: "Bulan ini", tahunan: "Tahun ini" } as const;
type Period = keyof typeof PERIODS;

// Rentang tanggal berdasarkan waktu Jakarta (UTC+7)
function range(p: Period): [string, string] {
  const now = new Date(Date.now() + 7 * 3600e3);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const y = now.getUTCFullYear(), m = now.getUTCMonth(), d = now.getUTCDate();
  if (p === "harian") return [iso(now), iso(now)];
  if (p === "mingguan") { const dow = (now.getUTCDay() + 6) % 7; return [iso(new Date(Date.UTC(y, m, d - dow))), iso(now)]; }
  if (p === "bulanan") return [iso(new Date(Date.UTC(y, m, 1))), iso(now)];
  return [iso(new Date(Date.UTC(y, 0, 1))), iso(now)];
}

export default async function DashboardPage({ searchParams }: { searchParams: { periode?: string } }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: member } = await supabase.from("business_members").select("business_id, role").eq("user_id", user.id).single();
  if (!member) redirect("/login");

  if (member.role === "karyawan") {
    return (
      <div className="max-w-xl space-y-2">
        <h1 className="text-2xl font-bold">Selamat datang</h1>
        <p className="text-ink-600">Fitur absensi dan slip gaji Anda akan tersedia di sini setelah modulnya selesai dibangun.</p>
      </div>
    );
  }

  const periode: Period = (searchParams.periode as Period) in PERIODS ? (searchParams.periode as Period) : "bulanan";
  const [from, to] = range(periode);
  const { data, error } = await supabase.rpc("dashboard_summary", { p_business: member.business_id, p_from: from, p_to: to });
  if (error || !data) {
    return <p role="alert" className="rounded-md bg-red-50 p-4 text-red-800">Data dashboard gagal dimuat. {error?.message}</p>;
  }
  const s = data as Record<string, number>;
  const cards: { label: string; value: string; strong?: boolean }[] = [
    { label: "Keuntungan bersih", value: rupiah(s.net_profit), strong: true },
    { label: "Total pemasukan", value: rupiah(s.total_income) },
    { label: "Total pengeluaran", value: rupiah(s.total_expense) },
    { label: "Total penjualan", value: rupiah(s.total_sales) },
    { label: "Total pembelian", value: rupiah(s.total_purchases) },
    { label: "Saldo kas", value: rupiah(s.cash_balance) },
    { label: "Saldo rekening", value: rupiah(s.bank_balance) },
    { label: "Total stok barang", value: String(s.total_stock) },
    { label: "Nilai persediaan", value: rupiah(s.inventory_value) },
    { label: "Jumlah karyawan", value: String(s.employee_count) },
    { label: "Hadir hari ini", value: String(s.present_today) },
    { label: "Kewajiban gaji", value: rupiah(s.payroll_liability) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <nav aria-label="Periode" className="flex rounded-md border border-ink-200 bg-white p-1">
          {(Object.keys(PERIODS) as Period[]).map((p) => (
            <Link key={p} href={`/dashboard?periode=${p}`} aria-current={p === periode ? "page" : undefined}
              className={clsx("h-9 rounded px-3 text-sm leading-9", p === periode ? "bg-brand-900 text-white" : "text-ink-600 hover:bg-ink-100")}>
              {PERIODS[p]}
            </Link>
          ))}
        </nav>
      </div>
      {s.low_stock_count > 0 && (
        <p className="rounded-md bg-amber-50 px-4 py-3 text-amber-900">{s.low_stock_count} barang stoknya menipis atau habis.</p>
      )}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className={clsx("rounded-lg p-4", c.strong ? "col-span-2 bg-brand-900 text-white" : "border border-ink-200 bg-white")}>
            <dt className={clsx("text-sm", c.strong ? "text-brand-100" : "text-ink-600")}>{c.label}</dt>
            <dd className={clsx("mt-1 font-bold", c.strong ? "text-3xl" : "text-xl")}>{c.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-ink-600">Keuntungan bersih = penjualan − harga pokok − biaya operasional. Grafik, transaksi terbaru, dan notifikasi menyusul bersama modulnya.</p>
    </div>
  );
}
