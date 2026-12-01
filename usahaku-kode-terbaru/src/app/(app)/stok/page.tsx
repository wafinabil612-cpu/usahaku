import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { rupiah, tanggal, hariIni } from "@/lib/format";
import { PageHeader, Fold, Badge, LinkButton } from "@/components/page";
import { ActionForm } from "@/components/forms";
import { DataTable } from "@/components/data-table";
import { Field } from "@/components/ui";
import { addProduct, addProductCategory } from "./actions";
import { ProductFields } from "./product-fields";

export const metadata = { title: "Stok & Inventaris" };
export const dynamic = "force-dynamic";

export default async function StokPage({ searchParams }: { searchParams: { tampil?: string } }) {
  const { supabase, businessId } = await requireMember(["owner", "admin"]);
  const semua = searchParams.tampil === "semua";
  let q = supabase.from("products").select("id, sku, barcode, name, stock, min_stock, cost_price, sell_price, is_active, has_expiry, expiry_date, product_categories(name)").eq("business_id", businessId).order("name");
  if (!semua) q = q.eq("is_active", true);
  const [{ data: products }, { data: cats }] = await Promise.all([q, supabase.from("product_categories").select("id, name").eq("business_id", businessId).order("name")]);
  const list = (products ?? []) as any[];
  const nilai = list.filter((p) => p.is_active).reduce((s, p) => s + p.stock * Number(p.cost_price), 0);
  const menipis = list.filter((p) => p.is_active && p.stock <= p.min_stock).length;
  const today = hariIni();
  return (
    <div>
      <PageHeader title="Stok & Inventaris">
        <LinkButton href={semua ? "/stok" : "/stok?tampil=semua"}>{semua ? "Sembunyikan nonaktif" : "Tampilkan nonaktif"}</LinkButton>
        <LinkButton href="/laporan?jenis=stok">Laporan stok</LinkButton>
        <LinkButton href="/laporan?jenis=barang-rusak">Barang rusak</LinkButton>
      </PageHeader>
      <p className="mb-4 text-sm text-ink-600">{list.filter((p) => p.is_active).length} barang aktif · nilai persediaan {rupiah(nilai)} · {menipis} stok menipis/habis</p>
      <Fold title="Tambah barang">
        <ActionForm action={addProduct} submit="Simpan barang" resetOnOk><ProductFields cats={cats ?? []} withInitial /></ActionForm>
      </Fold>
      <Fold title="Tambah kategori barang">
        <ActionForm action={addProductCategory} submit="Tambah kategori" resetOnOk><Field label="Nama kategori" name="name" /></ActionForm>
      </Fold>
      <DataTable placeholder="Cari nama, SKU, barcode, kategori…" align={["left", "left", "left", "right", "right", "right", "left"]}
        head={["Barang", "SKU", "Kategori", "Stok", "Harga modal", "Harga jual", "Status"]}
        empty="Belum ada barang. Tambahkan barang pertama Anda di atas."
        rows={list.map((p) => ({
          id: p.id, text: `${p.name} ${p.sku} ${p.barcode ?? ""} ${(Array.isArray(p.product_categories) ? p.product_categories[0] : p.product_categories)?.name ?? ""}`,
          cells: [
            <Link key="n" href={`/stok/${p.id}`} className="font-medium text-brand-700 underline">{p.name}</Link>, p.sku,
            (Array.isArray(p.product_categories) ? p.product_categories[0] : p.product_categories)?.name ?? "-",
            <span key="s" className={p.stock <= p.min_stock ? "font-bold text-red-700" : ""}>{p.stock}</span>,
            rupiah(p.cost_price), rupiah(p.sell_price),
            <div key="b" className="flex flex-wrap gap-1">
              {!p.is_active && <Badge tone="gray">Nonaktif</Badge>}
              {p.is_active && p.stock <= 0 && <Badge tone="red">Habis</Badge>}
              {p.is_active && p.stock > 0 && p.stock <= p.min_stock && <Badge tone="amber">Menipis</Badge>}
              {p.has_expiry && p.expiry_date && p.expiry_date < today && <Badge tone="red">Kedaluwarsa {tanggal(p.expiry_date)}</Badge>}
            </div>,
          ],
        }))} />
    </div>
  );
}
