"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard, must } from "@/lib/action";
import { uploadFile, hasFile, removeFile } from "@/lib/upload";
import type { FormState } from "@/components/ui";

const phone = z.string().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\+62|62|0)8[0-9]{7,12}$/, "Nomor telepon tidak valid"));
const password = z.string().min(10, "Password minimal 10 karakter").regex(/[a-z]/, "Harus memuat huruf kecil").regex(/[A-Z]/, "Harus memuat huruf besar").regex(/[0-9]/, "Harus memuat angka");

export async function updateProfile(_: FormState, fd: FormData) {
  return guard(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Sesi berakhir");
    const d = z.object({ full_name: z.string().trim().min(3, "Nama minimal 3 karakter").max(100), phone }).parse({ full_name: fd.get("full_name"), phone: fd.get("phone") });
    const patch: Record<string, string> = { full_name: d.full_name, phone: d.phone };
    const photo = fd.get("avatar");
    if (hasFile(photo)) {
      const { data: old } = await supabase.from("profiles").select("avatar_path").eq("id", user.id).single();
      patch.avatar_path = await uploadFile(supabase, "avatars", user.id, photo);
      await removeFile(supabase, "avatars", old?.avatar_path);
    }
    must(await supabase.from("profiles").update(patch).eq("id", user.id));
    revalidatePath("/", "layout");
  });
}

export async function changeEmail(_: FormState, fd: FormData) {
  return guard(async () => {
    const email = z.string().trim().toLowerCase().email("Format email tidak valid").parse(fd.get("email"));
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/profil` });
    if (error) throw new Error("Email gagal diubah. Pastikan email belum dipakai akun lain.");
    return "Tautan konfirmasi dikirim. Email baru berlaku setelah Anda mengkonfirmasi lewat email (cek email lama dan baru).";
  });
}

export async function changePassword(_: FormState, fd: FormData) {
  return guard(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) throw new Error("Sesi berakhir");
    const next = password.parse(fd.get("new_password"));
    if (next !== fd.get("confirm")) throw new Error("Konfirmasi password tidak sama");
    const { error: e1 } = await supabase.auth.signInWithPassword({ email: user.email, password: String(fd.get("current_password") ?? "") });
    if (e1) throw new Error("Password saat ini salah");
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw new Error("Password gagal diubah. Gunakan password yang berbeda.");
    return "Password berhasil diubah.";
  });
}

export async function logoutEverywhere() {
  const supabase = createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login");
}
