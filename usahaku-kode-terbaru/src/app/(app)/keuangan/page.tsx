import { requireMember } from "@/lib/auth";
import { rupiah, tanggal, hariIni, awalBulan, isoDate } from "@/lib/format";
import { PageHeader, Section, Fold, LinkButton, Badge } from "@/components/page";
import { ActionForm, ConfirmAction } from "@/components/forms";
import { DataTable } from "@/components/data-table";
import { Field, Select } from "@/components/ui";
import { addTransaction, transfer, voidTransaction, toggleReconcile, addAccount, addCategory } from "./actions";

export const metadata = { title: "Keuangan" };
export const dynamic = "force-dynamic";

const TYPE: Record<string, string> = { income: "Pemasukan", expense: "Pengeluaran", capital: "Modal", transfer_in: "Transfer masuk", transfer_out: "Transfer keluar" };
const IN = new Set(["income", "capital", "transfer_in"]);

export default async function KeuanganPage({ searchParams }: { searchParams: { dari?: string; sampai?: string; tipe?: string; akun?: string } }) {
  const { supabase, businessId, role } = await requireMember(["owner", "admin"]);
  const dari = isoDate(searchParams.dari) ?? awalBulan();
  const sampai = isoDate(searchParams.sampai) ?? hariIni();

  const [{ data: balances }, { data: cats }, { data: accs }] = await Promise.all([
    supabase.from("v_account_balances").select("id, name, type, balance").eq("business_id", businessId).order("name"),
    supabase.from("transaction_categories").select("id, name, kind").eq("business_id", businessId).order("name"),
    supabase.from("accounts").select("id, name, type, is_active").eq("business_id", businessId).eq("is_active", true).order("name"),
  ]);

  let q = supabase.from("financial_transactions")
    .select("id, trx_date, type, amount, description, reconciled, voided_at, void_reason, ref_type, account_id, accounts(name), transaction_categories(name)")
    .eq("business_id", businessId).gte("trx_date", dari).lte("trx_date", sampai).order("trx_date", { ascending: false }).order("created_at", { ascending: false }).limit(500);
  if (searchParams.tipe) q = q.eq("type", searchParams.tipe);
  if (searchParams.akun) q = q.eq("account_id", searchParams.akun);
  const { data: txs } = await q;
  const list = (txs ?? []) as any[];

  const live = list.filter((t) => !t.voided_at);
  const masuk = live.filter((t) => IN.has(t.type) && t.type !== "transfer_in").reduce((s, t) => s + Number(t.amount), 0);
  const keluar = live.filter((t) => !IN.has(t.type) && t.type !== "transfer_out").reduce((s, t) => s + Number(t.amount), 0);
  const belumCocok = live.filter((t) => !t.reconciled).length;
  const accOpts = (accs ?? []).map((a) => ({ value: a.id, label: a.name }));
  const catOpts = (cats ?? []).map((c) => ({ value: c.id, label: `${c.name} (${c.kind === "income" ? "masuk" : "keluar"})` }));
  const one = (v: any) => (Array.isArray(v) ? v[0] : v);

  return (
    <div>
      <PageHeader title="Keuangan">
        <LinkButton href="/keuangan/utang-piutang">Utang & piutang</LinkButton>
        <LinkButton href="/laporan?jenis=arus-kas">Laporan arus kas</LinkButton>
        <LinkButton href="/laporan?jenis=laba-rugi">Laporan laba rugi</LinkButton>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(balances ?? []).map((b) => (
          <div key={b.id} className="rounded-lg border border-ink-200 bg-white p-4">
            <p className="text-sm text-ink-600">{b.name}</p>
            <p className="mt-1 text-xl font-bold">{rupiah(b.balance)}</p>
          </div>
        ))}
        {(balances ?? []).length === 0 && <p className="col-span-full text-ink-600">Belum ada akun kas atau rekening. Owner dapat menambahkannya di bawah.</p>}
      </div>

      <Fold title="Catat pemasukan, pengeluaran, atau modal">
        <ActionForm action={addTransaction} resetOnOk>
          <Select label="Jenis" name="type" options={[{ value: "income", label: "Pemasukan" }, { value: "expense", label: "Pengeluaran" }, { value: "capital", label: "Modal" }]} />
          <Select label="Akun" name="account_id" options={accOpts} />
          <Field label="Nominal (Rp)" name="amount" type="number" min={1} step="1" inputMode="numeric" />
          <Field label="Tanggal" name="trx_date" type="date" defaultValue={hariIni()} />
          <Select label="Kategori" name="category_id" options={catOpts} required={false} empty="Tanpa kategori" />
          <Field label="Keterangan" name="description" required={false} maxLength={300} />
        </ActionForm>
      </Fold>

      <Fold title="Pindahkan saldo antar akun">
        <ActionForm action={transfer} submit="Pindahkan" resetOnOk>
          <Select label="Dari akun" name="from" options={accOpts} />
          <Select label="Ke akun" name="to" options={accOpts} />
          <Field label="Nominal (Rp)" name="amount" type="number" min={1} step="1" inputMode="numeric" />
          <Field label="Catatan" name="note" required={false} />
        </ActionForm>
      </Fold>

      {role === "owner" && (
        <Fold title="Kelola akun dan kategori">
          <div className="grid gap-6 md:grid-cols-2">
            <ActionForm action={addAccount} submit="Tambah akun" resetOnOk>
              <Field label="Nama akun" name="name" />
              <Select label="Jenis" name="type" options={[{ value: "cash", label: "Kas" }, { value: "bank", label: "Rekening bank" }, { value: "ewallet", label: "Dompet digital" }]} />
              <Field label="Nama bank" name="bank_name" required={false} />
              <Field label="Nomor rekening" name="account_number" required={false} />
              <Field label="Saldo awal (Rp)" name="opening_balance" type="number" min={0} step="1" defaultValue={0} />
            </ActionForm>
            <ActionForm action={addCategory} submit="Tambah kategori" resetOnOk>
              <Field label="Nama kategori" name="name" />
              <Select label="Untuk" name="kind" options={[{ value: "income", label: "Pemasukan" }, { value: "expense", label: "Pengeluaran" }]} />
            </ActionForm>
          </div>
        </Fold>
      )}

      <Section title="Riwayat transaksi">
        <form className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Dari" name="dari" type="date" defaultValue={dari} />
          <Field label="Sampai" name="sampai" type="date" defaultValue={sampai} />
          <Select label="Jenis" name="tipe" required={false} empty="Semua" defaultValue={searchParams.tipe} options={Object.entries(TYPE).map(([value, label]) => ({ value, label }))} />
          <Select label="Akun" name="akun" required={false} empty="Semua" defaultValue={searchParams.akun} options={accOpts} />
          <button className="h-11 self-end rounded-md border border-ink-200 px-4 font-medium">Terapkan filter</button>
        </form>
        <p className="mb-3 text-sm text-ink-600">Pemasukan {rupiah(masuk)} · Pengeluaran {rupiah(keluar)} · {belumCocok} transaksi belum dicocokkan dengan mutasi bank/kas</p>
        <DataTable placeholder="Cari keterangan, akun, kategori…" align={["left", "left", "left", "left", "right", "left", "left"]}
          head={["Tanggal", "Jenis", "Akun", "Kategori / keterangan", "Jumlah", "Status", "Aksi"]}
          rows={list.map((t) => ({
            id: t.id,
            text: `${t.trx_date} ${TYPE[t.type]} ${one(t.accounts)?.name ?? ""} ${one(t.transaction_categories)?.name ?? ""} ${t.description ?? ""}`,
            cells: [
              tanggal(t.trx_date), TYPE[t.type], one(t.accounts)?.name ?? "-",
              <span key="d">{one(t.transaction_categories)?.name ?? ""}{t.description ? ` · ${t.description}` : ""}</span>,
              <span key="a" className={t.voided_at ? "line-through text-ink-400" : IN.has(t.type) ? "text-brand-700" : ""}>{IN.has(t.type) ? "+" : "−"}{rupiah(t.amount)}</span>,
              t.voided_at ? <Badge key="s" tone="red">Void</Badge> : t.reconciled ? <Badge key="s" tone="green">Cocok</Badge> : <Badge key="s">Belum cocok</Badge>,
              <div key="x" className="flex gap-2">
                {!t.voided_at && (
                  <ActionForm action={toggleReconcile} submit={t.reconciled ? "Batal cocok" : "Cocokkan"} className="" variant="quiet">
                    <input type="hidden" name="id" value={t.id} /><input type="hidden" name="on" value={t.reconciled ? "0" : "1"} />
                  </ActionForm>
                )}
                {role === "owner" && !t.voided_at && (
                  <ConfirmAction action={voidTransaction} label="Void" title="Void transaksi ini?" text="Transaksi tidak dihapus, hanya dibatalkan dan tetap tercatat di riwayat.">
                    <input type="hidden" name="id" value={t.id} />
                    <Field label="Alasan" name="reason" />
                  </ConfirmAction>
                )}
              </div>,
            ],
          }))} />
        {list.length >= 500 && <p className="mt-2 text-sm text-amber-800">Menampilkan 500 transaksi terbaru. Persempit periode untuk melihat lainnya.</p>}
      </Section>
    </div>
  );
}
