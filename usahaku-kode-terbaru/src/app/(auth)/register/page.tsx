"use client";
import Link from "next/link";
import { useFormState } from "react-dom";
import { register } from "../actions";
import { Field, SubmitButton, Notice } from "@/components/ui";

export default function RegisterPage() {
  const [state, action] = useFormState(register, {});
  if (state.ok) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Cek email Anda</h1>
        <Notice state={state} />
        <Link href="/login" className="text-sm text-brand-700 underline">Kembali ke halaman masuk</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-2xl font-bold">Buat akun</h1>
      <Notice state={state} />
      <Field label="Nama lengkap" name="full_name" autoComplete="name" />
      <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" />
      <Field label="Nomor telepon" name="phone" type="tel" autoComplete="tel" inputMode="tel" hint="Contoh: 081234567890" />
      <Field label="Password" name="password" type="password" autoComplete="new-password" hint="Minimal 10 karakter, memuat huruf besar, huruf kecil, dan angka." />
      <Field label="Konfirmasi password" name="confirm" type="password" autoComplete="new-password" />
      {/* Honeypot: disembunyikan dari pengguna, bot biasanya mengisinya */}
      <div aria-hidden className="absolute -left-[9999px]">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="agree" required className="mt-1 h-4 w-4" />
        <span>Saya menyetujui <Link href="/kebijakan" target="_blank" className="text-brand-700 underline">Kebijakan Privasi dan Ketentuan Penggunaan</Link>.</span>
      </label>
      <SubmitButton>Daftar</SubmitButton>
      <p className="text-sm">Sudah punya akun? <Link href="/login" className="text-brand-700 underline">Masuk</Link></p>
    </form>
  );
}
