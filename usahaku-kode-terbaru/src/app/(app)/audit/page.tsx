import { requireMember } from "@/lib/auth";
import { tanggalWaktu } from "@/lib/format";
import { PageHeader } from "@/components/page";
import { DataTable } from "@/components/data-table";

export const metadata = { title: "Riwayat Aktivitas" };
export const dynamic = "force-dynamic";

const ACTION: Record<string, string> = { INSERT: "Dibuat", UPDATE: "Diubah", DELETE: "Dihapus" };

export default async function AuditPage({ searchParams }: { searchParams: { tabel?: string } }) {
  const { supabase, businessId } = await requireMember(["owner"]);
  let q = supabase.from("audit_logs").select("id, actor_id, table_name, record_id, action, old_data, new_data, created_at").eq("business_id", businessId).order("created_at", { ascending: false }).limit(300);
  if (searchParams.tabel) q = q.eq("table_name", searchParams.tabel);
  const { data } = await q;
  const logs = data ?? [];
  const ids = Array.from(new Set(logs.map((l) => l.actor_id).filter(Boolean)));
  const { data: profs } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const name = new Map((profs ?? []).map((p) => [p.id, p.full_name]));
  const tables = ["financial_transactions", "products", "sales", "purchases", "employees", "employee_compensation", "payroll", "payroll_items", "business_members", "businesses", "accounts"];
  const changed = (o: any, n: any) => !o || !n ? "" : Object.keys(n).filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k]) && k !== "updated_at").join(", ");
  return (
    <div>
      <PageHeader title="Riwayat Aktivitas" />
      <form className="mb-3 flex gap-2">
        <select name="tabel" defaultValue={searchParams.tabel ?? ""} className="h-11 rounded-md border border-ink-200 bg-white px-3">
          <option value="">Semua tabel</option>{tables.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button className="h-11 rounded-md border border-ink-200 px-4">Terapkan</button>
      </form>
      <DataTable head={["Waktu", "Pengguna", "Tabel", "Aksi", "Kolom berubah"]} placeholder="Cari aktivitas…"
        rows={logs.map((l) => ({ id: String(l.id), text: `${name.get(l.actor_id) ?? ""} ${l.table_name} ${ACTION[l.action]} ${changed(l.old_data, l.new_data)}`,
          cells: [tanggalWaktu(l.created_at), name.get(l.actor_id) ?? "Sistem", l.table_name, ACTION[l.action] ?? l.action, changed(l.old_data, l.new_data) || "-"] }))} />
    </div>
  );
}
