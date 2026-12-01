"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function logout() {
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const idSchema = z.string().uuid();

// Keamanan sebenarnya ada di RLS + trigger database; pemeriksaan ini hanya untuk pesan galat yang jelas.
export async function setMemberStatus(fd: FormData) {
  const id = idSchema.parse(fd.get("id"));
  const status = z.enum(["active", "rejected", "suspended", "pending"]).parse(fd.get("status"));
  const supabase = createClient();
  const { error } = await supabase.from("business_members").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/pengguna");
}

export async function setMemberRole(fd: FormData) {
  const id = idSchema.parse(fd.get("id"));
  const role = z.enum(["admin", "karyawan"]).parse(fd.get("role")); // 'owner' tidak bisa dipilih
  const supabase = createClient();
  const { error } = await supabase.from("business_members").update({ role }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/pengguna");
}
