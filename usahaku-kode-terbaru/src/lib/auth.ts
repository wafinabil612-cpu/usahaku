import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "owner" | "admin" | "karyawan";

/** Wajib login + anggota aktif. Keamanan data tetap dijaga RLS; ini untuk alur halaman. */
export async function requireMember(allowed?: Role[]) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: m } = await supabase.from("business_members").select("business_id, role, status").eq("user_id", user.id).maybeSingle();
  if (!m || m.status !== "active") redirect("/dashboard");
  if (allowed && !allowed.includes(m.role as Role)) redirect("/dashboard");
  return { supabase, user, role: m.role as Role, businessId: m.business_id as string };
}
