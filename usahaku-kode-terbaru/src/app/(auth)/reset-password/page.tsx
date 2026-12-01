"use client";
import { useFormState } from "react-dom";
import { resetPassword } from "../actions";
import { Field, SubmitButton, Notice } from "@/components/ui";

export default function ResetPasswordPage() {
  const [state, action] = useFormState(resetPassword, {});
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-2xl font-bold">Password baru</h1>
      <Notice state={state} />
      <Field label="Password baru" name="password" type="password" autoComplete="new-password" hint="Minimal 10 karakter, memuat huruf besar, huruf kecil, dan angka." />
      <Field label="Konfirmasi password baru" name="confirm" type="password" autoComplete="new-password" />
      <SubmitButton>Simpan password</SubmitButton>
    </form>
  );
}
