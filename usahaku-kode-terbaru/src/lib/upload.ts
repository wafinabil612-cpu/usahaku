import type { SupabaseClient } from "@supabase/supabase-js";

function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "application/pdf";
  return null;
}
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

/** Isi file diperiksa dari byte awalnya, bukan dari tipe yang diklaim browser. */
export async function uploadFile(supabase: SupabaseClient, bucket: string, folder: string, file: File, opts: { maxMB?: number; allowPdf?: boolean } = {}) {
  const maxMB = opts.maxMB ?? 2;
  if (!file || file.size === 0) throw new Error("File belum dipilih");
  if (file.size > maxMB * 1024 * 1024) throw new Error(`Ukuran file maksimal ${maxMB} MB`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type || (type === "application/pdf" && !opts.allowPdf)) throw new Error(opts.allowPdf ? "Format harus JPG, PNG, WebP, atau PDF" : "Format harus JPG, PNG, atau WebP");
  const path = `${folder}/${crypto.randomUUID()}.${EXT[type]}`;
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export const hasFile = (v: FormDataEntryValue | null): v is File => v instanceof File && v.size > 0;

export async function removeFile(supabase: SupabaseClient, bucket: string, path?: string | null) {
  if (path) await supabase.storage.from(bucket).remove([path]);
}

export async function signed(supabase: SupabaseClient, bucket: string, path?: string | null) {
  if (!path) return null;
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}
