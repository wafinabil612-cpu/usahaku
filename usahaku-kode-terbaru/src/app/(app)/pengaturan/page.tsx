import { requireMember } from "@/lib/auth";
import { signed } from "@/lib/upload";
import { PageHeader, Section } from "@/components/page";
import { ActionForm } from "@/components/forms";
import { Field, FileField, Textarea } from "@/components/ui";
import { updateBusiness } from "./actions";

export const metadata = { title: "Identitas Usaha" };
export const dynamic = "force-dynamic";

export default async function PengaturanPage() {
  const { supabase, businessId } = await requireMember(["owner"]);
  const { data: b } = await supabase.from("businesses").select("*").eq("id", businessId).single();
  const logo = await signed(supabase, "business-logos", b?.logo_path);
  const bank = (b?.bank_info ?? {}) as Record<string, string>;
  return (
    <div className="max-w-2xl">
      <PageHeader title="Identitas Usaha" />
      <p className="mb-4 text-sm text-ink-600">Perubahan di sini otomatis dipakai di dashboard, nota, slip gaji, dan semua laporan.</p>
      <ActionForm action={updateBusiness} className="space-y-4">
        <Section title="Usaha">
          {logo && <img src={logo} alt="Logo usaha" className="mb-3 h-20 w-20 rounded-md border border-ink-200 object-contain" />}
          <div className="space-y-3">
            <FileField label="Logo usaha" name="logo" hint="JPG, PNG, atau WebP, maksimal 2 MB. Kosongkan jika tidak diganti." />
            <Field label="Nama usaha" name="name" defaultValue={b?.name} />
            <Textarea label="Alamat usaha" name="address" defaultValue={b?.address} />
            <Field label="Nomor telepon usaha" name="phone" type="tel" defaultValue={b?.phone} required={false} />
            <Field label="Email usaha" name="email" type="email" defaultValue={b?.email} required={false} />
            <Textarea label="Deskripsi usaha" name="description" defaultValue={b?.description} />
            <Field label="Nama pemilik" name="owner_name" defaultValue={b?.owner_name} required={false} />
            <Field label="Nomor identitas pajak (NPWP)" name="tax_id" defaultValue={b?.tax_id} required={false} />
            <Textarea label="Catatan kaki nota" name="receipt_footer" defaultValue={b?.receipt_footer} />
          </div>
        </Section>
        <Section title="Rekening usaha">
          <div className="space-y-3">
            <Field label="Nama bank" name="bank_name" defaultValue={bank.bank} required={false} />
            <Field label="Nomor rekening" name="bank_account" defaultValue={bank.account} required={false} inputMode="numeric" />
            <Field label="Atas nama" name="bank_holder" defaultValue={bank.holder} required={false} />
          </div>
        </Section>
        <Section title="Aturan kerja dan gaji">
          <div className="space-y-3">
            <Field label="Jam masuk kerja" name="work_start" type="time" defaultValue={String(b?.work_start ?? "08:00").slice(0, 5)} />
            <Field label="Toleransi keterlambatan (menit)" name="late_tolerance_min" type="number" min={0} max={120} defaultValue={b?.late_tolerance_min ?? 10} />
            <Field label="Tanggal gajian tiap bulan (1–28)" name="payday" type="number" min={1} max={28} defaultValue={b?.payday ?? 25} />
          </div>
        </Section>
      </ActionForm>
    </div>
  );
}
