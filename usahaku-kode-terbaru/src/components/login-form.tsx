"use client";
import Link from "next/link";
import { useFormState } from "react-dom";
import { login } from "@/app/(auth)/actions";
import { Field, SubmitButton, Notice } from "@/components/ui";

export function LoginForm({ info }: { info?: string }) {
  const [state, action] = useFormState(login, {});
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-2xl font-bold">Masuk</h1>
      {info && <Notice state={{ message: info }} />}
      <Notice state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <SubmitButton>Masuk</SubmitButton>
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="text-brand-700 underline">Lupa password?</Link>
        <Link href="/register" className="text-brand-700 underline">Buat akun</Link>
      </div>
    </form>
  );
}
