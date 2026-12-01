"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { guard, must } from "@/lib/action";
import type { FormState } from "@/components/ui";

const uuid = z.string().uuid("Data tidak valid");
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");
const done = () => { revalidatePath("/keuangan"); revalidatePath("/keuangan/utang-piutang"); revalidatePath("/dashboard"); };

export async function addTransaction(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, user, businessId } = await requireMember(["owner", "admin"]);
    const d = z.object({
      account_id: uuid, type: z.enum(["income", "expense", "capital"]), amount: z.coerce.number().positive("Nominal harus lebih dari 0"),
      trx_date: date, category_id: z.string().optional(), description: z.string().trim().max(300).optional(),
    }).parse(Object.fromEntries(fd));
    must(await supabase.from("financial_transactions").insert({
      business_id: businessId, account_id: d.account_id, type: d.type, amount: d.amount, trx_date: d.trx_date,
      category_id: d.category_id || null, description: d.description || null, created_by: user.id,
    }));
    done();
  });
}

export async function transfer(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const d = z.object({ from: uuid, to: uuid, amount: z.coerce.number().positive("Nominal harus lebih dari 0"), note: z.string().max(200).optional() }).parse(Object.fromEntries(fd));
    must(await supabase.rpc("transfer_balance", { p_business: businessId, p_from: d.from, p_to: d.to, p_amount: d.amount, p_note: d.note || null }));
    done();
  });
}

export async function voidTransaction(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase } = await requireMember(["owner"]);
    const d = z.object({ id: uuid, reason: z.string().trim().min(3, "Alasan void wajib diisi").max(300) }).parse(Object.fromEntries(fd));
    must(await supabase.from("financial_transactions").update({ voided_at: new Date().toISOString(), void_reason: d.reason }).eq("id", d.id));
    done();
  });
}

export async function toggleReconcile(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase } = await requireMember(["owner", "admin"]);
    const id = uuid.parse(fd.get("id"));
    const on = fd.get("on") === "1";
    must(await supabase.from("financial_transactions").update({ reconciled: on, reconciled_at: on ? new Date().toISOString() : null }).eq("id", id));
    done();
  });
}

export async function addAccount(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner"]);
    const d = z.object({
      name: z.string().trim().min(2, "Nama akun wajib diisi").max(80), type: z.enum(["cash", "bank", "ewallet"]),
      bank_name: z.string().trim().max(80).optional(), account_number: z.string().trim().max(40).optional(), opening_balance: z.coerce.number().min(0).default(0),
    }).parse(Object.fromEntries(fd));
    must(await supabase.from("accounts").insert({ business_id: businessId, ...d, bank_name: d.bank_name || null, account_number: d.account_number || null }));
    done();
  });
}

export async function addCategory(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner", "admin"]);
    const d = z.object({ name: z.string().trim().min(2, "Nama kategori wajib diisi").max(60), kind: z.enum(["income", "expense"]) }).parse(Object.fromEntries(fd));
    must(await supabase.from("transaction_categories").insert({ business_id: businessId, ...d }));
    done();
  });
}

export async function payDebt(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase } = await requireMember(["owner", "admin"]);
    const d = z.object({ kind: z.enum(["sale", "purchase"]), id: uuid, account_id: uuid, amount: z.coerce.number().positive("Nominal harus lebih dari 0") }).parse(Object.fromEntries(fd));
    must(await supabase.rpc("record_payment", { p_kind: d.kind, p_id: d.id, p_account: d.account_id, p_amount: d.amount }));
    done(); revalidatePath("/penjualan"); revalidatePath("/pembelian");
  });
}
