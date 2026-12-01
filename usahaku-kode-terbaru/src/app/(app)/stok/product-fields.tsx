import { Field, FileField, Select } from "@/components/ui";

export function ProductFields({ p, cats, withInitial }: { p?: any; cats: { id: string; name: string }[]; withInitial?: boolean }) {
  return (
    <>
      <Field label="Nama barang" name="name" defaultValue={p?.name} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="SKU" name="sku" defaultValue={p?.sku} />
        <Field label="Barcode (opsional)" name="barcode" defaultValue={p?.barcode} required={false} />
      </div>
      <Select label="Kategori" name="category_id" required={false} empty="Tanpa kategori" defaultValue={p?.category_id} options={cats.map((c) => ({ value: c.id, label: c.name }))} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Harga modal (Rp)" name="cost_price" type="number" min={0} step="1" defaultValue={p?.cost_price ?? 0} />
        <Field label="Harga jual (Rp)" name="sell_price" type="number" min={0} step="1" defaultValue={p?.sell_price ?? 0} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {withInitial && <Field label="Stok awal" name="initial_stock" type="number" min={0} step="1" defaultValue={0} />}
        <Field label="Stok minimum" name="min_stock" type="number" min={0} step="1" defaultValue={p?.min_stock ?? 0} />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="has_expiry" defaultChecked={p?.has_expiry} className="h-4 w-4" /> Barang punya tanggal kedaluwarsa</label>
      <Field label="Tanggal kedaluwarsa" name="expiry_date" type="date" defaultValue={p?.expiry_date} required={false} />
      <FileField label="Foto barang" name="photo" hint="JPG, PNG, atau WebP, maksimal 2 MB." />
    </>
  );
}
