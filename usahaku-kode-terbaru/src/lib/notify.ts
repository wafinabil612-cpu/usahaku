import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { esc, tanggalWaktu } from "@/lib/format";

const MAX_ATTEMPTS = 5;

/** Kirim email "Pendaftaran Akun Baru UsahaKu" ke Owner. Aman dipanggil ulang (retry). */
export async function processRegistration(id: string): Promise<{ ok: boolean; error?: string }> {
  const db = createAdminClient();
  const { data: reg, error } = await db.from("registrations").select("*").eq("id", id).single();
  if (error || !reg) return { ok: false, error: "Data pendaftaran tidak ditemukan" };
  if (reg.notify_status === "sent") return { ok: true };
  if (reg.notify_attempts >= MAX_ATTEMPTS) return { ok: false, error: "Batas percobaan tercapai" };

  const to = process.env.OWNER_NOTIFY_EMAIL;
  const apiKey = process.env.RESEND_API_KEY;
  let failure: string | null = null;

  if (!to || !apiKey || !process.env.EMAIL_FROM) {
    failure = "Konfigurasi email (RESEND_API_KEY / EMAIL_FROM / OWNER_NOTIFY_EMAIL) belum lengkap";
  } else {
    try {
      const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
      const resend = new Resend(apiKey);
      const { error: sendError } = await resend.emails.send({
        from: process.env.EMAIL_FROM,
        to,
        subject: "Pendaftaran Akun Baru UsahaKu",
        html: `<div style="font-family:Arial,sans-serif;max-width:520px">
          <h2 style="color:#0F3D2E">Pendaftaran Akun Baru UsahaKu</h2>
          <table cellpadding="6" style="border-collapse:collapse">
            <tr><td><b>Nama</b></td><td>${esc(reg.full_name)}</td></tr>
            <tr><td><b>Email</b></td><td>${esc(reg.email)}</td></tr>
            <tr><td><b>Telepon</b></td><td>${esc(reg.phone ?? "-")}</td></tr>
            <tr><td><b>Waktu daftar</b></td><td>${esc(tanggalWaktu(reg.created_at))} WIB</td></tr>
            <tr><td><b>Status</b></td><td>Menunggu persetujuan</td></tr>
          </table>
          <p><a href="${esc(site)}/pengguna" style="background:#0F3D2E;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Kelola pengguna</a></p>
        </div>`,
      });
      if (sendError) failure = sendError.message;
    } catch (e) {
      failure = e instanceof Error ? e.message : "Gagal mengirim email";
    }
  }

  await db.from("registrations").update(
    failure
      ? { notify_status: "failed", notify_error: failure, notify_attempts: reg.notify_attempts + 1 }
      : { notify_status: "sent", notify_error: null, notify_attempts: reg.notify_attempts + 1, notified_at: new Date().toISOString() }
  ).eq("id", id);

  return failure ? { ok: false, error: failure } : { ok: true };
}
