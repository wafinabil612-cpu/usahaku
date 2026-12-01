"use client";
import { useMemo, useState } from "react";
import { useFormState } from "react-dom";
import { Notice, SubmitButton, type FormState } from "./ui";

type Product = { id: string; name: string; sku: string; barcode: string | null; stock: number; price: number; cost: number };
type Opt = { id: string; name: string };
type Line = { product_id: string; qty: number; price: number; discount: number };
const rp = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const box = "h-11 w-full rounded-md border border-ink-200 bg-white px-3";

/** Formulir keranjang untuk penjualan (mode "sale") dan pembelian (mode "purchase"). */
export function TrxForm({ mode, products, parties, accounts, action }: {
  mode: "sale" | "purchase"; products: Product[]; parties: Opt[]; accounts: Opt[];
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
}) {
  const [state, act] = useFormState(action, {});
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState(0);
  const [paidMode, setPaidMode] = useState<"lunas" | "sebagian">("lunas");
  const [paid, setPaid] = useState(0);
  const sale = mode === "sale";
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return products.filter((p) => `${p.name} ${p.sku} ${p.barcode ?? ""}`.toLowerCase().includes(s)).slice(0, 8);
  }, [q, products]);

  const add = (p: Product) => {
    setLines((l) => l.some((x) => x.product_id === p.id) ? l.map((x) => x.product_id === p.id ? { ...x, qty: x.qty + 1 } : x) : [...l, { product_id: p.id, qty: 1, price: sale ? p.price : p.cost, discount: 0 }]);
    setQ("");
  };
  const upd = (id: string, patch: Partial<Line>) => setLines((l) => l.map((x) => x.product_id === id ? { ...x, ...patch } : x));
  const del = (id: string) => setLines((l) => l.filter((x) => x.product_id !== id));
  const sub = lines.reduce((s, l) => s + l.price * l.qty - l.discount, 0);
  const total = Math.max(sub - (sale ? discount : 0), 0);
  const paidFinal = paidMode === "lunas" ? total : Math.min(paid, total);
  const payload = JSON.stringify(lines.map((l) => ({ product_id: l.product_id, qty: l.qty, ...(sale ? { unit_price: l.price, discount: l.discount } : { unit_cost: l.price }) })));

  return (
    <form action={act} className="space-y-4">
      <Notice state={state} />
      <input type="hidden" name="items" value={payload} />
      <input type="hidden" name="paid" value={paidFinal} />
      <div>
        <label htmlFor="cari" className="mb-1 block text-sm font-medium">Cari barang (nama, SKU, atau barcode)</label>
        <input id="cari" value={q} onChange={(e) => setQ(e.target.value)} className={box} autoComplete="off" placeholder="Ketik untuk mencari…" />
        {hits.length > 0 && (
          <ul className="mt-1 divide-y divide-ink-100 rounded-md border border-ink-200 bg-white">
            {hits.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => add(p)} disabled={sale && p.stock <= 0} className="flex w-full items-center justify-between px-3 py-3 text-left hover:bg-ink-50 disabled:opacity-40">
                  <span><b>{p.name}</b> <span className="text-sm text-ink-600">{p.sku}</span></span>
                  <span className="text-sm text-ink-600">Stok {p.stock} · {rp(sale ? p.price : p.cost)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {q.trim() && hits.length === 0 && <p className="mt-1 text-sm text-ink-600">Barang tidak ditemukan.</p>}
      </div>

      {lines.length === 0 ? <p className="rounded-md border border-dashed border-ink-200 p-6 text-center text-ink-600">Keranjang kosong. Cari barang lalu pilih untuk menambahkannya.</p> : (
        <ul className="space-y-3">
          {lines.map((l) => {
            const p = byId.get(l.product_id)!;
            return (
              <li key={l.product_id} className="rounded-lg border border-ink-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{p.name} <span className="text-sm text-ink-600">Stok {p.stock}</span></p>
                  <button type="button" onClick={() => del(l.product_id)} className="h-9 rounded-md px-2 text-sm text-red-800 hover:bg-red-50" aria-label={`Hapus ${p.name}`}>Hapus</button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <label className="text-xs text-ink-600">Jumlah
                    <input type="number" inputMode="numeric" min={1} max={sale ? p.stock : undefined} value={l.qty} onChange={(e) => upd(l.product_id, { qty: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} className={box} />
                  </label>
                  <label className="text-xs text-ink-600">{sale ? "Harga satuan" : "Harga beli"}
                    <input type="number" inputMode="numeric" min={0} value={l.price} onChange={(e) => upd(l.product_id, { price: Math.max(0, Number(e.target.value) || 0) })} className={box} />
                  </label>
                  {sale && <label className="text-xs text-ink-600">Diskon (Rp)
                    <input type="number" inputMode="numeric" min={0} value={l.discount} onChange={(e) => upd(l.product_id, { discount: Math.max(0, Number(e.target.value) || 0) })} className={box} />
                  </label>}
                </div>
                <p className="mt-2 text-right font-semibold">{rp(l.price * l.qty - l.discount)}</p>
              </li>
            );
          })}
        </ul>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">{sale ? "Pelanggan (opsional)" : "Pemasok (opsional)"}
          <select name={sale ? "customer_id" : "supplier_id"} className={box} defaultValue=""><option value="">{sale ? "Pelanggan umum" : "Tanpa pemasok"}</option>{parties.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        {sale && (
          <label className="text-sm font-medium">Metode pembayaran
            <select name="method" className={box} defaultValue="cash"><option value="cash">Tunai</option><option value="transfer">Transfer</option><option value="qris">QRIS</option></select>
          </label>
        )}
        <label className="text-sm font-medium">{sale ? "Masuk ke akun" : "Dibayar dari akun"}
          <select name="account_id" className={box} defaultValue={accounts[0]?.id ?? ""} required={paidFinal > 0}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        </label>
        {sale && <label className="text-sm font-medium">Diskon transaksi (Rp)
          <input type="number" inputMode="numeric" min={0} value={discount} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} className={box} />
        </label>}
        <label className="text-sm font-medium">Pembayaran
          <select value={paidMode} onChange={(e) => setPaidMode(e.target.value as any)} className={box}><option value="lunas">Lunas</option><option value="sebagian">Sebagian / belum bayar</option></select>
        </label>
        {paidMode === "sebagian" && <label className="text-sm font-medium">Jumlah dibayar sekarang (Rp)
          <input type="number" inputMode="numeric" min={0} value={paid} onChange={(e) => setPaid(Math.max(0, Number(e.target.value) || 0))} className={box} />
        </label>}
        {paidMode === "sebagian" && <label className="text-sm font-medium">Jatuh tempo
          <input type="date" name="due_date" className={box} />
        </label>}
        <label className="text-sm font-medium sm:col-span-2">Catatan
          <input name="note" maxLength={300} className={box} />
        </label>
      </div>

      <div className="rounded-lg bg-brand-900 p-4 text-white">
        <div className="flex justify-between text-sm"><span>Subtotal</span><span>{rp(sub)}</span></div>
        {sale && discount > 0 && <div className="flex justify-between text-sm"><span>Diskon</span><span>−{rp(discount)}</span></div>}
        <div className="mt-1 flex justify-between text-xl font-bold"><span>Total</span><span>{rp(total)}</span></div>
        {paidFinal < total && <div className="flex justify-between text-sm text-brand-100"><span>Sisa tagihan</span><span>{rp(total - paidFinal)}</span></div>}
      </div>
      <SubmitButton>{sale ? "Simpan penjualan" : "Simpan pembelian"}</SubmitButton>
    </form>
  );
}
