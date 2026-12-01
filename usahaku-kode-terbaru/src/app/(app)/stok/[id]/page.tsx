import Link from "next/link";
import QRCode from "qrcode";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { signed } from "@/lib/upload";
import { rupiah, tanggalWaktu } from "@/lib/format";
import { PageHeader, Section, Fold } from "@/components/page";
import { ActionForm, ConfirmAction } from "@/components/forms";
import { DataTable } from "@/components/data-table";
import { Field, Select } from "@/components/ui";
import { updateProduct, adjustStock, opname, setProductActive, deleteProduct } from "../actions";
import { ProductFields } from "../product-fields";

export const dynamic = "force-dynamic";

const MOVE: Record<string, string> = {
  purchase_in: "Pembelian masuk", sale_out: "Penjualan keluar", sale_return_in: "Retur penjualan", purchase_return_out: "Retur pembelian",
  adjustment_in: "Penyesuaian masuk", adjustment_out: "Penyesuaian keluar", damaged: "Rusak", lost: "Hilang", expired: "Kedaluwarsa", opname: "Stok opname",
};

export default async function ProdukPage({ params }: { params: { id: string } }) {
  const { supabase, businessId, role } = await requireMember(["owner", "admin"]);
  const { data: p } = await supabase.from("products").select("*").eq("id", params.id).eq("business_id", businessId).maybeSingle();
  if (!p) notFound();
  const [{ data: cats }, { data: moves }, photo, qr] = await Promise.all([
    supabase.from("product_categories").select("id, name").eq("business_id", businessId).order("name"),
    supabase.from("stock_movements").select("id, movement_type, qty_change, stock_after, note, created_at").eq("product_id", p.id).order("created_at", { ascending: false }).limit(100),
    signed(supabase, "product-photos", p.photo_path),
    QRCode.toDataURL(p.barcode || p.sku, { margin: 1, width: 160 }),
  ]);
  return (
    <div className="max-w-3xl">
      <PageHeader title={p.name}><Link href="/stok" className="text-sm text-brand-700 underline">← Semua barang</Link></PageHeader>
      <Section>
        <div className="flex flex-wrap items-start gap-4">
          {photo && <img src={photo} alt={`Foto ${p.name}`} className="h-28 w-28 rounded-md border border-ink-200 object-cover" />}
          <div className="text-sm">
            <p>SKU <b>{p.sku}</b>{p.barcode && <> · Barcode <b>{p.barcode}</b></>}</p>
            <p className="mt-1 text-2xl font-bold">Stok {p.stock}</p>
            <p className="text-ink-600">Minimum {p.min_stock} · Modal {rupiah(p.cost_price)} · Jual {rupiah(p.sell_price)}</p>
            {!p.is_active && <p className="mt-1 font-medium text-amber-800">Barang ini nonaktif dan tidak muncul di kasir.</p>}
          </div>
          <div className="text-center"><img src={qr} alt={`Kode QR ${p.sku}`} className="h-28 w-28" /><p className="text-xs text-ink-600">Kode QR</p></div>
        </div>
      </Section>
      <Fold title="Ubah data barang"><ActionForm action={updateProduct.bind(null, p.id)}><ProductFields p={p} cats={cats ?? []} /></ActionForm></Fold>
      <Fold title="Tambah, kurangi, atau catat barang rusak/hilang/kedaluwarsa">
        <ActionForm action={adjustStock.bind(null, p.id)} submit="Catat" resetOnOk>
          <Select label="Jenis" name="type" options={[
            { value: "adjustment_in", label: "Tambah stok (masuk)" }, { value: "adjustment_out", label: "Kurangi stok (keluar)" },
            { value: "damaged", label: "Barang rusak" }, { value: "lost", label: "Barang hilang" }, { value: "expired", label: "Barang kedaluwarsa" }]} />
          <Field label="Jumlah" name="qty" type="number" min={1} step="1" />
          <Field label="Catatan" name="note" required={false} />
        </ActionForm>
      </Fold>
      <Fold title="Stok opname (hitung fisik)">
        <ActionForm action={opname.bind(null, p.id)} submit="Sesuaikan stok" resetOnOk>
          <Field label="Jumlah hasil hitung fisik" name="counted" type="number" min={0} step="1" hint={`Stok di sistem saat ini: ${p.stock}`} />
          <Field label="Catatan" name="note" required={false} />
        </ActionForm>
      </Fold>
      <Section title="Tindakan lain">
        <div className="flex flex-wrap gap-2">
          <ConfirmAction action={setProductActive.bind(null, p.id, !p.is_active)} danger={p.is_active}
            label={p.is_active ? "Nonaktifkan barang" : "Aktifkan kembali"} title={p.is_active ? "Nonaktifkan barang ini?" : "Aktifkan barang ini?"}
            text={p.is_active ? "Barang tidak muncul di kasir dan pembelian, riwayatnya tetap tersimpan." : undefined} />
          {role === "owner" && (
            <ConfirmAction action={deleteProduct.bind(null, p.id)} label="Hapus permanen" title="Hapus barang secara permanen?" text="Hanya bisa jika barang belum punya riwayat apa pun. Jika sudah ada riwayat, nonaktifkan saja." />
          )}
        </div>
      </Section>
      <Section title="Riwayat pergerakan stok">
        <DataTable head={["Waktu", "Jenis", "Perubahan", "Stok setelah", "Catatan"]} align={["left", "left", "right", "right", "left"]} placeholder="Cari…"
          rows={(moves ?? []).map((m) => ({ id: m.id, text: `${MOVE[m.movement_type]} ${m.note ?? ""}`,
            cells: [tanggalWaktu(m.created_at), MOVE[m.movement_type], <span key="q" className={m.qty_change < 0 ? "text-red-700" : "text-brand-700"}>{m.qty_change > 0 ? "+" : ""}{m.qty_change}</span>, m.stock_after ?? "-", m.note ?? "-"] }))} />
      </Section>
    </div>
  );
}
