"use client";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, BarChart, Bar } from "recharts";

const rp = (v: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const full = (v: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v);

export function IncomeExpenseChart({ data }: { data: { tanggal: string; pemasukan: number; pengeluaran: number }[] }) {
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid stroke="#ECEFED" vertical={false} />
          <XAxis dataKey="tanggal" tickFormatter={(d: string) => d.slice(5)} fontSize={12} minTickGap={24} />
          <YAxis tickFormatter={rp} fontSize={12} width={44} />
          <Tooltip formatter={(v: number) => full(v)} />
          <Legend />
          <Line type="monotone" dataKey="pemasukan" name="Pemasukan" stroke="#1B6B52" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="pengeluaran" name="Pengeluaran" stroke="#B45309" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlySalesChart({ data }: { data: { bulan: string; penjualan: number }[] }) {
  return (
    <div className="h-64 min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <CartesianGrid stroke="#ECEFED" vertical={false} />
          <XAxis dataKey="bulan" tickFormatter={(d: string) => d.slice(2)} fontSize={12} />
          <YAxis tickFormatter={rp} fontSize={12} width={44} />
          <Tooltip formatter={(v: number) => full(v)} />
          <Bar dataKey="penjualan" name="Penjualan" fill="#0F3D2E" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
