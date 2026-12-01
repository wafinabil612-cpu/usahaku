"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/ui";

const site = () => process.env.NEXT_PUBLIC_SITE_URL ?? "";

const password = z.string()
  .min(10, "Password minimal 10 karakter")
  .regex(/[a-z]/, "Password harus memuat huruf kecil")
  .regex(/[A-Z]/, "Password harus memuat huruf besar")
  .regex(/[0-9]/, "Password harus memuat angka");

const registerSchema = z.object({
  full_name: z.string().trim().min(3, "Nama lengkap minimal 3 karakter").max(100),
  email: z.string().trim().toLowerCase().email("Format email tidak valid"),
  phone: z.string().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\+62|62|0)8[0-9]{7,12}$/, "Nomor telepon tidak valid")),
  password,
  confirm: z.string(),
  agree: z.literal("on", { errorMap: () => ({ message: "Anda harus menyetujui kebijakan privasi dan ketentuan penggunaan" }) }),
}).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Konfirmasi password tidak sama" });

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("website")) return { ok: true, message: "Pendaftaran diterima." }; // honeypot anti-bot
  const parsed = registerSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { full_name, email, phone, password: pw } = parsed.data;
  const supabase = createClient();
  const { error } = await supabase.auth.signUp({
    email, password: pw,
    options: { data: { full_name, phone }, emailRedirectTo: `${site()}/auth/callback?next=/dashboard` },
  });
  if (error) {
    if (error.status === 429) return { error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
    return { error: "Pendaftaran gagal. Periksa data Anda lalu coba lagi." };
  }
  return { ok: true, message: "Pendaftaran berhasil. Buka email Anda dan klik tautan verifikasi. Setelah itu akun menunggu persetujuan Owner." };
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const pw = String(fd.get("password") ?? "");
  if (!email || !pw) return { error: "Email dan password wajib diisi" };
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
  if (error) {
    if (error.status === 429) return { error: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." };
    if (error.code === "email_not_confirmed") return { error: "Email belum diverifikasi. Buka email Anda dan klik tautan verifikasi." };
    return { error: "Email atau password salah" };
  }
  redirect("/dashboard");
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { error: "Format email tidak valid" };
  const supabase = createClient();
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${site()}/auth/callback?next=/reset-password` });
  // Respons sama apa pun hasilnya, agar tidak membocorkan email yang terdaftar
  return { ok: true, message: "Jika email terdaftar, tautan reset password sudah dikirim." };
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const pw = password.safeParse(fd.get("password"));
  if (!pw.success) return { error: pw.error.issues[0].message };
  if (fd.get("password") !== fd.get("confirm")) return { error: "Konfirmasi password tidak sama" };
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Tautan reset kedaluwarsa. Minta tautan baru." };
  const { error } = await supabase.auth.updateUser({ password: pw.data });
  if (error) return { error: "Password gagal diubah. Gunakan password yang berbeda dari sebelumnya." };
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login?reset=1");
}
