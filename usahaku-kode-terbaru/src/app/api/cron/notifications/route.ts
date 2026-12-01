import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { processRegistration } from "@/lib/notify";

// Coba ulang email pendaftaran yang gagal. Vercel mengirim "Authorization: Bearer $CRON_SECRET".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = createAdminClient();
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data } = await db.from("registrations").select("id")
    .in("notify_status", ["pending", "failed"]).lt("notify_attempts", 5).gte("created_at", since).limit(50);
  let sent = 0, failed = 0;
  for (const r of data ?? []) { (await processRegistration(r.id)).ok ? sent++ : failed++; }
  return NextResponse.json({ sent, failed });
}
