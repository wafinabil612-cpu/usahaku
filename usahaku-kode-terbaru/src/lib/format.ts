export const rupiah = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(n ?? 0));

export const tanggalWaktu = (d: string | Date) =>
  new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(d));

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export const tanggal = (d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(d)) : "-";

export const jam = (d: string | Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("id-ID", { timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(d)) : "-";

/** Tanggal hari ini di Jakarta, format YYYY-MM-DD */
export const hariIni = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
export const awalBulan = () => hariIni().slice(0, 8) + "01";
export const isoDate = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
