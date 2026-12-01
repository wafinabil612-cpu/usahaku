export const metadata = { title: "Kebijakan Privasi dan Ketentuan Penggunaan" };

export default function KebijakanPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-10 leading-relaxed">
      <h1 className="text-2xl font-bold">Kebijakan Privasi dan Ketentuan Penggunaan</h1>
      <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">Draf awal. Owner perlu menelaah dan menyesuaikannya (sebaiknya bersama penasihat hukum) sebelum aplikasi dipakai karyawan.</p>
      <h2 className="text-lg font-semibold">Data yang kami simpan</h2>
      <p>Nama, email, nomor telepon, data absensi (jam, dan lokasi/foto bila fitur dipakai), serta data usaha yang Anda input: transaksi, stok, karyawan, dan penggajian.</p>
      <h2 className="text-lg font-semibold">Tujuan penggunaan</h2>
      <p>Data hanya dipakai untuk menjalankan aplikasi manajemen usaha ini. Data gaji hanya dapat dilihat Owner dan karyawan yang bersangkutan.</p>
      <h2 className="text-lg font-semibold">Keamanan</h2>
      <p>Password disimpan dalam bentuk hash. Akses data dibatasi berdasarkan peran. Perubahan data penting tercatat dalam log audit.</p>
      <h2 className="text-lg font-semibold">Ketentuan penggunaan</h2>
      <p>Akun bersifat pribadi dan tidak boleh dibagikan. Akun baru aktif setelah disetujui Owner. Owner dapat menonaktifkan akun kapan saja.</p>
      <h2 className="text-lg font-semibold">Permintaan data</h2>
      <p>Untuk mengubah atau menghapus data pribadi Anda, hubungi Owner usaha.</p>
    </main>
  );
}
