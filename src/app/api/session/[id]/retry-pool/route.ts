import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getSessionState } from "@/lib/session";
import { generateRound1Pool, generateRound2Pool } from "@/lib/round";
import type { Preferences, Role, SearchBrief } from "@/lib/types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const role: Role | undefined = body?.role;

  const db = supabaseServer();

  const { data: session } = await db
    .from("sessions")
    .select("id, status, couple_id, round, last_brief")
    .eq("id", id)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (session.status !== "pool_failed") {
    const state = await getSessionState(db, id, role);
    return NextResponse.json(state);
  }

  const { data: claimed } = await db
    .from("sessions")
    .update({ status: "generating_pool" })
    .eq("id", id)
    .eq("status", "pool_failed")
    .select("id")
    .maybeSingle();

  if (claimed) {
    const { data: participants } = await db
      .from("participants")
      .select("role, finished_round, preferences")
      .eq("session_id", id);

    const a = participants?.find((p) => p.role === "A");
    const b = participants?.find((p) => p.role === "B");

    if (a?.preferences && b?.preferences) {
      const bothFinishedRound1 = a.finished_round >= 1 && b.finished_round >= 1;

      try {
        if (bothFinishedRound1) {
          await generateRound2Pool(
            db,
            id,
            a.preferences as Preferences,
            b.preferences as Preferences,
            session.last_brief as SearchBrief
          );
        } else {
          await generateRound1Pool(
            db,
            id,
            session.couple_id,
            a.preferences as Preferences,
            b.preferences as Preferences
          );
        }
      } catch {
        // generateRound*Pool already reverted status to "pool_failed" on error.
      }
    }
  }

  const state = await getSessionState(db, id, role);
  return NextResponse.json(state);
}
