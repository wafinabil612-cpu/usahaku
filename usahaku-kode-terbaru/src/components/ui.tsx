"use client";
import { useFormStatus } from "react-dom";
import clsx from "clsx";

export type FormState = { error?: string; message?: string; ok?: boolean };

const input = "h-11 w-full rounded-md border border-ink-200 bg-white px-3 text-base text-ink-900 placeholder:text-ink-400 focus:border-brand-700";

export function Field({ label, name, type = "text", autoComplete, hint, required = true, inputMode, defaultValue, step, min, max, placeholder, maxLength }: {
  label: string; name: string; type?: string; autoComplete?: string; hint?: string; required?: boolean;
  inputMode?: "text" | "tel" | "email" | "numeric" | "decimal"; defaultValue?: string | number | null; step?: string; min?: string | number; max?: string | number;
  placeholder?: string; maxLength?: number;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium text-ink-900">{label}</label>
      <input id={name} name={name} type={type} autoComplete={autoComplete} required={required} inputMode={inputMode}
        defaultValue={defaultValue ?? undefined} step={step} min={min} max={max} placeholder={placeholder} maxLength={maxLength} className={input} />
      {hint && <p className="mt-1 text-xs text-ink-600">{hint}</p>}
    </div>
  );
}

export function Select({ label, name, options, defaultValue, required = true, empty }: {
  label: string; name: string; options: { value: string; label: string }[]; defaultValue?: string | null; required?: boolean; empty?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium text-ink-900">{label}</label>
      <select id={name} name={name} required={required} defaultValue={defaultValue ?? ""} className={input}>
        {(empty !== undefined || !required) && <option value="">{empty ?? "— Pilih —"}</option>}
        {required && empty === undefined && !defaultValue && <option value="" disabled>— Pilih —</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Textarea({ label, name, defaultValue, required = false, rows = 3 }: { label: string; name: string; defaultValue?: string | null; required?: boolean; rows?: number }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium text-ink-900">{label}</label>
      <textarea id={name} name={name} rows={rows} required={required} defaultValue={defaultValue ?? undefined}
        className="w-full rounded-md border border-ink-200 bg-white px-3 py-2 text-base focus:border-brand-700" />
    </div>
  );
}

export function FileField({ label, name, accept = "image/jpeg,image/png,image/webp", hint, capture }: { label: string; name: string; accept?: string; hint?: string; capture?: "user" | "environment" }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium text-ink-900">{label}</label>
      <input id={name} name={name} type="file" accept={accept} capture={capture}
        className="block w-full text-sm file:mr-3 file:h-10 file:rounded-md file:border-0 file:bg-brand-50 file:px-4 file:font-medium file:text-brand-900" />
      {hint && <p className="mt-1 text-xs text-ink-600">{hint}</p>}
    </div>
  );
}

export function SubmitButton({ children, variant = "primary", inline = false }: { children: React.ReactNode; variant?: "primary" | "danger" | "quiet"; inline?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending}
      className={clsx("h-11 rounded-md px-4 text-base font-semibold disabled:opacity-60", inline ? "" : "w-full",
        variant === "primary" && "bg-brand-900 text-white hover:bg-brand-800",
        variant === "danger" && "bg-red-700 text-white hover:bg-red-800",
        variant === "quiet" && "border border-ink-200 bg-white text-ink-900 hover:bg-ink-100")}>
      {pending ? "Memproses…" : children}
    </button>
  );
}

export function Notice({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>;
  if (state.message) return <p role="status" className="rounded-md bg-brand-50 px-3 py-2 text-sm text-brand-900">{state.message}</p>;
  return null;
}
