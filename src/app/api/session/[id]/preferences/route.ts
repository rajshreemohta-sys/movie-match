import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getSessionState } from "@/lib/session";
import { generateRound1Pool } from "@/lib/round";
import type { Preferences, Role } from "@/lib/types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const role: Role | undefined = body?.role;
  const preferences: Preferences | undefined = body?.preferences;

  if (!role || !preferences) {
    return NextResponse.json({ error: "role and preferences are required" }, { status: 400 });
  }

  const db = supabaseServer();

  const { data: session } = await db
    .from("sessions")
    .select("id, couple_id, status")
    .eq("id", id)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const { error: updateError } = await db
    .from("participants")
    .update({ preferences, submitted_at: new Date().toISOString() })
    .eq("session_id", id)
    .eq("role", role);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  const { data: participants } = await db
    .from("participants")
    .select("role, preferences, submitted_at")
    .eq("session_id", id);

  const a = participants?.find((p) => p.role === "A");
  const b = participants?.find((p) => p.role === "B");

  if (a?.submitted_at && b?.submitted_at) {
    // Both partners have submitted. Atomically claim the transition so two
    // near-simultaneous submissions don't both trigger Gemini/TMDB/RapidAPI calls.
    const { data: claimed } = await db
      .from("sessions")
      .update({ status: "generating_pool" })
      .eq("id", id)
      .eq("status", "collecting_preferences")
      .select("id")
      .maybeSingle();

    if (claimed) {
      await generateRound1Pool(
        db,
        id,
        session.couple_id,
        a.preferences as Preferences,
        b.preferences as Preferences
      );
    }
  }

  const state = await getSessionState(db, id, role);
  return NextResponse.json(state);
}
