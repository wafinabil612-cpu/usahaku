import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Masuk" };

export default function LoginPage({ searchParams }: { searchParams: { reset?: string; error?: string } }) {
  const info = searchParams.reset ? "Password berhasil diubah. Silakan masuk."
    : searchParams.error ? "Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru." : undefined;
  return <LoginForm info={info} />;
}
