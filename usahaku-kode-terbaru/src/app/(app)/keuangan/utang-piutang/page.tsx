import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { rupiah, tanggal } from "@/lib/format";
import { PageHeader, Section, Badge } from "@/components/page";
import { ConfirmAction } from "@/components/forms";
import { DataTable } from "@/components/data-table";
import { Field, Select } from "@/components/ui";
import { payDebt } from "../actions";

export const metadata = { title: "Utang & Piutang" };
export const dynamic = "force-dynamic";

export default async function UtangPiutangPage() {
  const { supabase, businessId } = await requireMember(["owner", "admin"]);
  const [{ data: recv }, { data: pay }, { data: accs }] = await Promise.all([
    supabase.from("v_receivables").select("*").eq("business_id", businessId).order("due_date", { ascending: true, nullsFirst: false }),
    supabase.from("v_payables").select("*").eq("business_id", businessId).order("due_date", { ascending: true, nullsFirst: false }),
    supabase.from("accounts").select("id, name").eq("business_id", businessId).eq("is_active", true).order("name"),
  ]);
  const opts = (accs ?? []).map((a) => ({ value: a.id, label: a.name }));
  const today = new Date().toISOString().slice(0, 10);
  const total = (l: any[] | null) => (l ?? []).reduce((s, r) => s + Number(r.outstanding), 0);

  const row = (r: any, kind: "sale" | "purchase") => {
    const no = kind === "sale" ? r.invoice_no : r.purchase_no;
    const who = kind === "sale" ? r.customer : r.supplier;
    return {
      id: r.id, text: `${no} ${who ?? ""}`,
      cells: [
        <Link key="n" href={`/${kind === "sale" ? "penjualan" : "pembelian"}/${r.id}`} className="text-brand-700 underline">{no}</Link>,
        who ?? "-", rupiah(r.total), rupiah(r.amount_paid), <b key="s">{rupiah(r.outstanding)}</b>,
        r.due_date ? <span key="d">{tanggal(r.due_date)} {r.due_date < today && <Badge tone="red">Lewat</Badge>}</span> : "-",
        <ConfirmAction key="p" action={payDebt} danger={false} label={kind === "sale" ? "Terima pembayaran" : "Bayar"} title={kind === "sale" ? "Catat pembayaran piutang" : "Catat pembayaran utang"}>
          <input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={r.id} />
          <Select label="Akun" name="account_id" options={opts} />
          <Field label="Nominal (Rp)" name="amount" type="number" min={1} max={Number(r.outstanding)} defaultValue={Number(r.outstanding)} step="1" />
        </ConfirmAction>,
      ],
    };
  };
  const head = ["Nomor", "Pihak", "Total", "Dibayar", "Sisa", "Jatuh tempo", "Aksi"];
  const align: ("left" | "right")[] = ["left", "left", "right", "right", "right", "left", "left"];
  return (
    <div>
      <PageHeader title="Utang & Piutang" />
      <Section title={`Piutang pelanggan · sisa ${rupiah(total(recv))}`}>
        <DataTable head={head} align={align} empty="Tidak ada piutang. Semua penjualan sudah lunas." rows={(recv ?? []).map((r) => row(r, "sale"))} />
      </Section>
      <Section title={`Utang ke pemasok · sisa ${rupiah(total(pay))}`}>
        <DataTable head={head} align={align} empty="Tidak ada utang. Semua pembelian sudah lunas." rows={(pay ?? []).map((r) => row(r, "purchase"))} />
      </Section>
    </div>
  );
}
