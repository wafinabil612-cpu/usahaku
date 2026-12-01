import Link from "next/link";
import { requireMember } from "@/lib/auth";
import { tanggalWaktu } from "@/lib/format";
import { PageHeader, Badge } from "@/components/page";
import { ActionForm } from "@/components/forms";
import { markRead } from "./actions";

export const metadata = { title: "Notifikasi" };
export const dynamic = "force-dynamic";

export default async function NotifikasiPage() {
  const { supabase, user } = await requireMember();
  const { data } = await supabase.from("notifications").select("id, title, body, link, read_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  const rows = data ?? [];
  return (
    <div className="max-w-2xl">
      <PageHeader title="Notifikasi">
        {rows.some((r) => !r.read_at) && <ActionForm action={markRead} submit="Tandai semua dibaca" className="" variant="quiet" />}
      </PageHeader>
      {rows.length === 0 && <p className="text-ink-600">Belum ada notifikasi. Peringatan stok, transaksi, tagihan, dan absensi akan muncul di sini.</p>}
      <ul className="space-y-2">
        {rows.map((n) => (
          <li key={n.id} className={`rounded-lg border p-3 ${n.read_at ? "border-ink-200 bg-white" : "border-brand-700 bg-brand-50"}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{n.title} {!n.read_at && <Badge tone="green">Baru</Badge>}</p>
                {n.body && <p className="text-sm text-ink-600">{n.body}</p>}
                <p className="mt-1 text-xs text-ink-400">{tanggalWaktu(n.created_at)}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                {n.link && <Link href={n.link} className="h-9 rounded-md border border-ink-200 px-3 text-sm leading-9">Buka</Link>}
                {!n.read_at && <ActionForm action={markRead} submit="Dibaca" className="" variant="quiet"><input type="hidden" name="id" value={n.id} /></ActionForm>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
