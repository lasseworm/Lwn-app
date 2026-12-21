import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/keepalive – kaldes én gang i døgnet af Vercel Cron (se vercel.json).
 * Laver en lille læsning i databasen, så Supabase-projektet ikke går i dvale,
 * når ingen har brugt appen i et stykke tid.
 *
 * Kræver ikke login (se lib/supabase/proxy.ts). Er CRON_SECRET sat i Vercel,
 * sender Vercel den som "Authorization: Bearer …", og andre kald afvises.
 * Svaret indeholder ingen data – kun om databasen svarede.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { error } = await createAdminClient()
    .from("program_blocks")
    .select("id", { count: "exact", head: true });

  if (error) {
    console.error("keepalive: databasen svarede ikke", error.message);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
