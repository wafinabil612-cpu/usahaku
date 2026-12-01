import { requireMember } from "@/lib/auth";
import { signed } from "@/lib/upload";
import { tanggalWaktu } from "@/lib/format";
import { PageHeader, Section, Badge } from "@/components/page";
import { ActionForm, ConfirmAction } from "@/components/forms";
import { Field, FileField } from "@/components/ui";
import { updateProfile, changeEmail, changePassword, logoutEverywhere } from "./actions";

export const metadata = { title: "Pengaturan Profil" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { active: "Aktif", pending: "Menunggu", suspended: "Nonaktif", rejected: "Ditolak" };

export default async function ProfilPage() {
  const { supabase, user, role } = await requireMember();
  const { data: p } = await supabase.from("profiles").select("full_name, phone, avatar_path, registered_at").eq("id", user.id).single();
  const { data: m } = await supabase.from("business_members").select("status").eq("user_id", user.id).single();
  const avatar = await signed(supabase, "avatars", p?.avatar_path);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Pengaturan Profil" />
      <Section title="Informasi akun">
        <div className="flex items-center gap-4">
          {avatar ? <img src={avatar} alt="Foto profil" className="h-16 w-16 rounded-full object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-full bg-brand-100 text-xl font-bold text-brand-900">{(p?.full_name ?? "?").slice(0, 1)}</div>}
          <dl className="text-sm">
            <dd className="text-base font-semibold">{p?.full_name}</dd>
            <dd className="text-ink-600">{user.email}</dd>
            <dd className="mt-1 flex flex-wrap gap-2"><Badge tone="green" >{role}</Badge><Badge>{STATUS[m?.status ?? ""] ?? "-"}</Badge></dd>
            <dd className="mt-1 text-ink-600">Terdaftar {p?.registered_at ? tanggalWaktu(p.registered_at) : "-"}</dd>
          </dl>
        </div>
      </Section>
      <Section title="Ubah data pribadi">
        <ActionForm action={updateProfile}>
          <Field label="Nama lengkap" name="full_name" defaultValue={p?.full_name} autoComplete="name" />
          <Field label="Nomor telepon" name="phone" type="tel" defaultValue={p?.phone} autoComplete="tel" />
          <FileField label="Foto profil" name="avatar" hint="JPG, PNG, atau WebP, maksimal 2 MB. Kosongkan jika tidak diganti." />
        </ActionForm>
      </Section>
      <Section title="Ubah email">
        <ActionForm action={changeEmail} submit="Kirim konfirmasi">
          <Field label="Email baru" name="email" type="email" autoComplete="email" />
        </ActionForm>
      </Section>
      <Section title="Ubah password">
        <ActionForm action={changePassword} submit="Ubah password" resetOnOk>
          <Field label="Password saat ini" name="current_password" type="password" autoComplete="current-password" />
          <Field label="Password baru" name="new_password" type="password" autoComplete="new-password" hint="Minimal 10 karakter, huruf besar, huruf kecil, dan angka." />
          <Field label="Konfirmasi password baru" name="confirm" type="password" autoComplete="new-password" />
        </ActionForm>
      </Section>
      <Section title="Keamanan sesi">
        <p className="mb-3 text-sm text-ink-600">Keluar dari semua perangkat, termasuk perangkat ini.</p>
        <ConfirmAction action={async () => { "use server"; await logoutEverywhere(); return {}; }} label="Keluar dari semua perangkat" title="Keluar dari semua perangkat?" text="Anda harus masuk lagi di setiap perangkat." />
      </Section>
    </div>
  );
}
