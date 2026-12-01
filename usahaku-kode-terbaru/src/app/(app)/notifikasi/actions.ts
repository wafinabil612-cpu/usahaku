"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { guard, must } from "@/lib/action";
import type { FormState } from "@/components/ui";

export async function markRead(_: FormState, fd: FormData) {
  return guard(async () => {
    const supabase = createClient();
    const id = fd.get("id");
    const q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    must(await (typeof id === "string" && id ? q.eq("id", id) : q));
    revalidatePath("/", "layout");
  });
}
