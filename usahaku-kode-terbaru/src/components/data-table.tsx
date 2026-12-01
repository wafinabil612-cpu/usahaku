"use client";
import { useMemo, useState } from "react";

export type Row = { id: string; text: string; cells: React.ReactNode[] };

export function DataTable({ head, rows, align = [], empty = "Belum ada data.", placeholder = "Cari…", pageSize = 25 }: {
  head: string[]; rows: Row[]; align?: ("left" | "right")[]; empty?: string; placeholder?: string; pageSize?: number;
}) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const filtered = useMemo(() => rows.filter((r) => r.text.toLowerCase().includes(q.trim().toLowerCase())), [rows, q]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const slice = filtered.slice(cur * pageSize, (cur + 1) * pageSize);
  return (
    <div className="space-y-3">
      <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder={placeholder} aria-label="Cari"
        className="h-11 w-full rounded-md border border-ink-200 bg-white px-3 md:max-w-sm" />
      <div className="overflow-x-auto rounded-lg border border-ink-200 bg-white">
        <table className="w-full min-w-max text-left text-sm">
          <thead className="bg-ink-50 text-ink-600">
            <tr>{head.map((h, i) => <th key={h} className={`px-3 py-2 font-medium ${align[i] === "right" ? "text-right" : ""}`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {slice.length === 0 && <tr><td colSpan={head.length} className="px-3 py-8 text-center text-ink-600">{rows.length === 0 ? empty : "Tidak ada hasil yang cocok."}</td></tr>}
            {slice.map((r) => (
              <tr key={r.id} className="border-t border-ink-100">
                {r.cells.map((c, i) => <td key={i} className={`px-3 py-2 align-top ${align[i] === "right" ? "text-right tabular-nums" : ""}`}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <button disabled={cur === 0} onClick={() => setPage(cur - 1)} className="h-10 rounded-md border border-ink-200 px-3 disabled:opacity-40">Sebelumnya</button>
          <span>Halaman {cur + 1} dari {pages}</span>
          <button disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="h-10 rounded-md border border-ink-200 px-3 disabled:opacity-40">Berikutnya</button>
        </div>
      )}
    </div>
  );
}
