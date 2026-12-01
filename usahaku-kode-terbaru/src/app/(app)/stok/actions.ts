"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { guard, must } from "@/lib/action";
import { uploadFile, hasFile, removeFile } from "@/lib/upload";
import type { FormState } from "@/components/ui";

const uuid = z.string().uuid("Data tidak valid");
const done = (id?: string) => { revalidatePath("/stok"); if (id) revalidatePath(`/stok/${id}`); revalidatePath("/dashboard"); };

const productSchema = z.object({
  sku: z.string().trim().min(1, "SKU wajib diisi").max(60),
  name: z.string().trim().min(2, "Nama barang wajib diisi").max(150),
  barcode: z.string().trim().max(60).optional(),
  category_id: z.string().optional(),
  cost_price: z.coerce.number().min(0, "Harga modal tidak valid"),
  sell_price: z.coerce.number().min(0, "Harga jual tidak valid"),
  min_stock: z.coerce.number().int().min(0),
  has_expiry: z.string().optional(),
  expiry_date: z.string().optional(),
});

export async function addProduct(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const d = productSchema.extend({ initial_stock: z.coerce.number().int().min(0).default(0) }).parse(Object.fromEntries(fd));
    const photo = fd.get("photo");
    const photo_path = hasFile(photo) ? await uploadFile(supabase, "product-photos", businessId, photo) : null;
    const { data, error } = await supabase.from("products").insert({
      business_id: businessId, sku: d.sku, name: d.name, barcode: d.barcode || null, category_id: d.category_id || null,
      cost_price: d.cost_price, sell_price: d.sell_price, min_stock: d.min_stock, has_expiry: d.has_expiry === "on",
      expiry_date: d.has_expiry === "on" && d.expiry_date ? d.expiry_date : null, photo_path,
    }).select("id").single();
    if (error) throw new Error(error.message);
    if (d.initial_stock > 0) must(await supabase.rpc("adjust_stock", { p_business: businessId, p_product: data.id, p_type: "adjustment_in", p_qty: d.initial_stock, p_note: "Stok awal" }));
    done();
  });
}

export async function updateProduct(id: string, _: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    uuid.parse(id);
    const d = productSchema.parse(Object.fromEntries(fd));
    const patch: Record<string, unknown> = {
      sku: d.sku, name: d.name, barcode: d.barcode || null, category_id: d.category_id || null, cost_price: d.cost_price,
      sell_price: d.sell_price, min_stock: d.min_stock, has_expiry: d.has_expiry === "on", expiry_date: d.has_expiry === "on" && d.expiry_date ? d.expiry_date : null,
    };
    const photo = fd.get("photo");
    if (hasFile(photo)) {
      const { data: old } = await supabase.from("products").select("photo_path").eq("id", id).single();
      patch.photo_path = await uploadFile(supabase, "product-photos", businessId, photo);
      await removeFile(supabase, "product-photos", old?.photo_path);
    }
    must(await supabase.from("products").update(patch).eq("id", id).eq("business_id", businessId));
    done(id);
  });
}

export async function setProductActive(id: string, active: boolean, _: FormState) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    must(await supabase.from("products").update({ is_active: active }).eq("id", uuid.parse(id)).eq("business_id", businessId));
    done(id);
  });
}

export async function deleteProduct(id: string, _: FormState) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner"]);
    uuid.parse(id);
    const { data: p } = await supabase.from("products").select("photo_path").eq("id", id).single();
    const { error } = await supabase.from("products").delete().eq("id", id).eq("business_id", businessId);
    if (error) {
      if (error.message.includes("foreign key")) throw new Error("Barang sudah punya riwayat transaksi/stok sehingga tidak boleh dihapus permanen. Nonaktifkan saja.");
      throw new Error(error.message);
    }
    await removeFile(supabase, "product-photos", p?.photo_path);
    done();
    redirect("/stok");
  });
}

export async function adjustStock(id: string, _: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const d = z.object({
      type: z.enum(["adjustment_in", "adjustment_out", "damaged", "lost", "expired"]),
      qty: z.coerce.number().int().positive("Jumlah harus lebih dari 0"), note: z.string().trim().max(200).optional(),
    }).parse(Object.fromEntries(fd));
    must(await supabase.rpc("adjust_stock", { p_business: businessId, p_product: uuid.parse(id), p_type: d.type, p_qty: d.qty, p_note: d.note || null }));
    done(id);
  });
}

export async function opname(id: string, _: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const d = z.object({ counted: z.coerce.number().int().min(0, "Jumlah tidak valid"), note: z.string().trim().max(200).optional() }).parse(Object.fromEntries(fd));
    const { data, error } = await supabase.rpc("stock_opname", { p_business: businessId, p_product: uuid.parse(id), p_counted: d.counted, p_note: d.note || null });
    if (error) throw new Error(error.message);
    done(id);
    return data === 0 ? "Hasil hitung sama dengan stok sistem. Tidak ada perubahan." : `Stok disesuaikan (${data > 0 ? "+" : ""}${data}).`;
  });
}

export async function addProductCategory(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const name = z.string().trim().min(2, "Nama kategori wajib diisi").max(60).parse(fd.get("name"));
    must(await supabase.from("product_categories").insert({ business_id: businessId, name }));
    done();
  });
}
