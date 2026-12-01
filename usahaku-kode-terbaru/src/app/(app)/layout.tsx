import Link from "next/link";
import { redirect } from "next/navigation";
import { LayoutDashboard, Users, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { logout } from "./actions";

export const dynamic = "force-dynamic";

function Gate({ title, text }: { title: string; text: string }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-5">
      <h1 className="text-2xl font-bold text-brand-900">{title}</h1>
      <p className="text-ink-600">{text}</p>
      <form action={logout}><button className="h-11 rounded-md border border-ink-200 bg-white px-4 font-medium">Keluar</button></form>
    </main>
  );
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: member } = await supabase.from("business_members").select("business_id, role, status").eq("user_id", user.id).maybeSingle();
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();

  if (!member) return <Gate title="Akun belum terhubung" text="Akun Anda belum terdaftar pada usaha mana pun. Hubungi Owner." />;
  if (member.status === "pending") return <Gate title="Menunggu persetujuan" text="Email Anda sudah terverifikasi. Owner perlu mengaktifkan akun Anda sebelum Anda dapat masuk ke aplikasi." />;
  if (member.status === "rejected") return <Gate title="Pendaftaran ditolak" text="Pendaftaran akun Anda tidak disetujui. Hubungi Owner jika ini keliru." />;
  if (member.status === "suspended") return <Gate title="Akun dinonaktifkan" text="Akun Anda dinonaktifkan oleh Owner." />;

  const { data: biz } = await supabase.from("business_public").select("name").eq("id", member.business_id).maybeSingle();

  const nav = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ...(member.role === "owner" ? [{ href: "/pengguna", label: "Pengguna", icon: Users }] : []),
  ];

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="bg-brand-900 text-white md:sticky md:top-0 md:h-screen md:p-5">
        <div className="flex items-center justify-between px-4 py-3 md:block md:px-0 md:py-0">
          <p className="text-lg font-bold">{biz?.name ?? "UsahaKu"}</p>
          <p className="hidden text-xs text-brand-100 md:mt-1 md:block">UsahaKu</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 md:mt-8 md:flex-col md:px-0 md:pb-0">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex h-11 shrink-0 items-center gap-3 rounded-md px-3 hover:bg-brand-800">
              <Icon size={18} aria-hidden /> {label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-ink-200 bg-white px-4 md:px-8">
          <p className="truncate text-sm text-ink-600">{profile?.full_name ?? user.email} · <span className="capitalize">{member.role}</span></p>
          <form action={logout}>
            <button className="flex h-10 items-center gap-2 rounded-md px-3 text-sm hover:bg-ink-100"><LogOut size={16} aria-hidden /> Keluar</button>
          </form>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
