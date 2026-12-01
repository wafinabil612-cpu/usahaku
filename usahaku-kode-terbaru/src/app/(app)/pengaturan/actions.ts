"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { guard, must } from "@/lib/action";
import { uploadFile, hasFile, removeFile } from "@/lib/upload";
import type { FormState } from "@/components/ui";

const opt = z.string().trim().max(300).optional().transform((v) => v || null);

export async function updateBusiness(_: FormState, fd: FormData) {
  return guard(async () => {
    const { supabase, businessId } = await requireMember(["owner"]);
    const d = z.object({
      name: z.string().trim().min(2, "Nama usaha wajib diisi").max(120),
      address: opt, phone: opt, email: z.string().trim().email("Email usaha tidak valid").or(z.literal("")).transform((v) => v || null),
      description: opt, owner_name: opt, tax_id: opt, receipt_footer: opt,
      bank_name: opt, bank_account: opt, bank_holder: opt,
      work_start: z.string().regex(/^\d{2}:\d{2}$/, "Jam masuk tidak valid"),
      late_tolerance_min: z.coerce.number().int().min(0).max(120),
      payday: z.coerce.number().int().min(1).max(28),
    }).parse(Object.fromEntries(fd));
    const patch: Record<string, unknown> = {
      name: d.name, address: d.address, phone: d.phone, email: d.email, description: d.description, owner_name: d.owner_name,
      tax_id: d.tax_id, receipt_footer: d.receipt_footer, work_start: d.work_start, late_tolerance_min: d.late_tolerance_min, payday: d.payday,
      bank_info: { bank: d.bank_name, account: d.bank_account, holder: d.bank_holder },
    };
    const logo = fd.get("logo");
    if (hasFile(logo)) {
      const { data: old } = await supabase.from("businesses").select("logo_path").eq("id", businessId).single();
      patch.logo_path = await uploadFile(supabase, "business-logos", businessId, logo);
      await removeFile(supabase, "business-logos", old?.logo_path);
    }
    must(await supabase.from("businesses").update(patch).eq("id", businessId));
    revalidatePath("/", "layout");
  });
}
