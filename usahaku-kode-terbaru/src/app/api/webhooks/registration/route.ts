import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { processRegistration } from "@/lib/notify";

// Dipanggil oleh Supabase Database Webhook (INSERT pada tabel public.registrations).
// Header wajib: x-webhook-secret = WEBHOOK_SECRET
export async function POST(req: Request) {
  const expected = process.env.WEBHOOK_SECRET ?? "";
  const given = req.headers.get("x-webhook-secret") ?? "";
  const a = Buffer.from(given), b = Buffer.from(expected);
  if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const id = body?.record?.id;
  if (typeof id !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const result = await processRegistration(id); // data dibaca ulang dari DB, payload tidak dipercaya
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
