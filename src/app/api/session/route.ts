import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const coupleId: string | undefined = body?.coupleId;

  const db = supabaseServer();

  const sessionInsert: Record<string, unknown> = { status: "waiting_for_b", round: 1 };
  if (coupleId) sessionInsert.couple_id = coupleId;

  const { data: session, error: sessionError } = await db
    .from("sessions")
    .insert(sessionInsert)
    .select("id, couple_id")
    .single();

  if (sessionError || !session) {
    return NextResponse.json({ error: sessionError?.message ?? "Failed to create session" }, { status: 500 });
  }

  const { error: participantError } = await db
    .from("participants")
    .insert({ session_id: session.id, role: "A" });

  if (participantError) {
    return NextResponse.json({ error: participantError.message }, { status: 500 });
  }

  return NextResponse.json({ sessionId: session.id, coupleId: session.couple_id, role: "A" });
}
