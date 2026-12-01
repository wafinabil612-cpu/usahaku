"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { guard, must } from "@/lib/action";
import type { FormState } from "@/components/ui";

const uuid = z.string().uuid("Data tidak valid");
const refresh = () => { ["/penjualan", "/stok", "/keuangan", "/dashboard", "/keuangan/utang-piutang"].forEach((p) => revalidatePath(p)); };

export async function createSale(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const d = z.object({
      customer_id: z.string().optional(), method: z.enum(["cash", "transfer", "qris"]), account_id: z.string().optional(),
      paid: z.coerce.number().min(0), due_date: z.string().optional(), note: z.string().max(300).optional(), items: z.string(),
    }).parse(Object.fromEntries(fd));
    const items = JSON.parse(d.items);
    if (!Array.isArray(items) || items.length === 0) throw new Error("Keranjang masih kosong");
    const discount = Number(fd.get("discount_total") ?? 0);
    const { data, error } = await supabase.rpc("create_sale", {
      p_business: businessId, p_customer: d.customer_id || null, p_method: d.method, p_account: d.account_id || null,
      p_discount: discount, p_paid: d.paid, p_items: items, p_note: d.note || null,
    });
    if (error) throw new Error(error.message);
    if (d.due_date) await supabase.from("sales").update({ due_date: d.due_date }).eq("id", data);
    refresh();
    redirect(`/penjualan/${data}`);
  });
}

export async function returnSale(id: string, _: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase } = await requireMember(["owner", "admin"]);
    const d = z.object({ reason: z.string().trim().min(3, "Alasan retur wajib diisi").max(300), account_id: z.string().optional() }).parse(Object.fromEntries(fd));
    must(await supabase.rpc("return_sale", { p_sale: uuid.parse(id), p_reason: d.reason, p_refund_account: d.account_id || null }));
    refresh(); revalidatePath(`/penjualan/${id}`);
  });
}

export async function addParty(table: "customers" | "suppliers", _: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const d = z.object({ name: z.string().trim().min(2, "Nama wajib diisi").max(120), phone: z.string().trim().max(30).optional(), address: z.string().trim().max(300).optional() }).parse(Object.fromEntries(fd));
    must(await supabase.from(table).insert({ business_id: businessId, name: d.name, phone: d.phone || null, address: d.address || null }));
    revalidatePath(table === "customers" ? "/pelanggan" : "/pemasok");
  });
}

export async function deleteParty(table: "customers" | "suppliers", id: string, _: FormState) {
  return guard(async () => {
    const { supabase } = await requireMember(["owner"]);
    const { error } = await supabase.from(table).delete().eq("id", uuid.parse(id));
    if (error) throw new Error(error.message.includes("foreign key") ? "Sudah dipakai pada transaksi, tidak bisa dihapus." : error.message);
    revalidatePath(table === "customers" ? "/pelanggan" : "/pemasok");
  });
}
