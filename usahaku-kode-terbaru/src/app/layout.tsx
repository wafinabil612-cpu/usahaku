import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: { default: "UsahaKu", template: "%s · UsahaKu" },
  description: "Kendalikan Usaha, Pantau Keuangan, Kelola Bisnis.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0F3D2E" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={figtree.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
