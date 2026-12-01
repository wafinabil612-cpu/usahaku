export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-brand-900 p-12 text-white md:flex">
        <p className="text-2xl font-bold">UsahaKu</p>
        <div>
          <p className="max-w-sm text-4xl font-bold leading-tight">Kendalikan usaha, pantau keuangan, kelola bisnis.</p>
          <p className="mt-4 max-w-sm text-brand-100">Kas, stok, penjualan, karyawan, dan laporan dalam satu tempat.</p>
        </div>
        <p className="text-sm text-brand-100">Business Control Center</p>
      </aside>
      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <p className="mb-8 text-2xl font-bold text-brand-900 md:hidden">UsahaKu</p>
          {children}
        </div>
      </section>
    </main>
  );
}
