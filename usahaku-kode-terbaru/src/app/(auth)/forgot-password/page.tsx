"use client";
import Link from "next/link";
import { useFormState } from "react-dom";
import { forgotPassword } from "../actions";
import { Field, SubmitButton, Notice } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [state, action] = useFormState(forgotPassword, {});
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-2xl font-bold">Lupa password</h1>
      <p className="text-sm text-ink-600">Masukkan email akun Anda. Kami kirim tautan untuk membuat password baru.</p>
      <Notice state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" />
      <SubmitButton>Kirim tautan reset</SubmitButton>
      <Link href="/login" className="block text-sm text-brand-700 underline">Kembali ke halaman masuk</Link>
    </form>
  );
}
