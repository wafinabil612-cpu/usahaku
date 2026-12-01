import type { FormState } from "@/components/ui";

function translate(m = ""): string {
  if (m.includes("duplicate key")) return "Data sudah ada (duplikat).";
  if (m.includes("row-level security")) return "Anda tidak berwenang melakukan ini.";
  if (m.includes("violates foreign key")) return "Data masih dipakai oleh data lain.";
  if (m.includes("violates check constraint")) return "Nilai yang dimasukkan tidak valid.";
  return m || "Terjadi kesalahan";
}

/** Bungkus aksi server: galat menjadi pesan yang ramah, bukan halaman error. */
export async function guard(fn: () => Promise<string | void>): Promise<FormState> {
  try {
    const msg = await fn();
    return { ok: true, message: msg || "Tersimpan" };
  } catch (e: any) {
    if (typeof e?.digest === "string" && e.digest.startsWith("NEXT_REDIRECT")) throw e;
    if (e?.name === "ZodError") return { error: e.issues?.[0]?.message ?? "Data tidak valid" };
    return { error: translate(e?.message) };
  }
}

export function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
