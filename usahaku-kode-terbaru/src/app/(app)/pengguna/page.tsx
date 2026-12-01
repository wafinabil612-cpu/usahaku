import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { tanggalWaktu } from "@/lib/format";
import { setMemberRole, setMemberStatus } from "../actions";

export const metadata = { title: "Pengguna" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { pending: "Menunggu", active: "Aktif", rejected: "Ditolak", suspended: "Nonaktif" };

export default async function PenggunaPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: me } = await supabase.from("business_members").select("role").eq("user_id", user.id).single();
  if (me?.role !== "owner") redirect("/dashboard");

  const { data: members, error } = await supabase
    .from("business_members")
    .select("id, role, status, created_at, profiles(full_name, phone)")
    .order("created_at", { ascending: false });
  if (error) return <p role="alert" className="rounded-md bg-red-50 p-4 text-red-800">Gagal memuat pengguna: {error.message}</p>;

  const rows = (members ?? []) as any[];
  const btn = "h-10 rounded-md px-3 text-sm font-medium";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pengguna</h1>
      {rows.length === 0 && <p className="text-ink-600">Belum ada pengguna. Akun yang mendaftar akan muncul di sini untuk Anda setujui.</p>}
      <ul className="space-y-3">
        {rows.map((m) => {
          const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
          const isOwner = m.role === "owner";
          return (
            <li key={m.id} className="rounded-lg border border-ink-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{p?.full_name ?? "-"}</p>
                  <p className="text-sm text-ink-600">{p?.phone ?? "-"} · Daftar {tanggalWaktu(m.created_at)}</p>
                </div>
                <span className="rounded-full bg-ink-100 px-3 py-1 text-sm">{STATUS[m.status]} · <span className="capitalize">{m.role}</span></span>
              </div>
              {!isOwner && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {m.status !== "active" && (
                    <form action={setMemberStatus}>
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value="active" />
                      <button className={`${btn} bg-brand-900 text-white`}>Aktifkan</button>
                    </form>
                  )}
                  {m.status === "pending" && (
                    <form action={setMemberStatus}>
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value="rejected" />
                      <button className={`${btn} border border-ink-200`}>Tolak</button>
                    </form>
                  )}
                  {m.status === "active" && (
                    <form action={setMemberStatus}>
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value="suspended" />
                      <button className={`${btn} border border-ink-200`}>Nonaktifkan</button>
                    </form>
                  )}
                  <form action={setMemberRole} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={m.id} />
                    <label className="sr-only" htmlFor={`role-${m.id}`}>Role</label>
                    <select id={`role-${m.id}`} name="role" defaultValue={m.role} className="h-10 rounded-md border border-ink-200 bg-white px-2 text-sm">
                      <option value="karyawan">Karyawan</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button className={`${btn} border border-ink-200`}>Simpan role</button>
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
