import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getSessionState } from "@/lib/session";
import { generateRound2Pool, computeFinalists } from "@/lib/round";
import { refreshStreamingOptions } from "@/lib/streaming";
import type { MediaType, Preferences, Role, SearchBrief } from "@/lib/types";

const otherRole = (role: Role): Role => (role === "A" ? "B" : "A");

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const role: Role | undefined = body?.role;
  const tmdbId: number | undefined = body?.tmdbId;
  const mediaType: MediaType | undefined = body?.mediaType;
  const direction: "like" | "pass" | undefined = body?.direction;

  if (!role || !tmdbId || !mediaType || !direction) {
    return NextResponse.json({ error: "role, tmdbId, mediaType and direction are required" }, { status: 400 });
  }

  const db = supabaseServer();

  const { data: session } = await db
    .from("sessions")
    .select("id, status, round, couple_id, last_brief")
    .eq("id", id)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (session.status !== "swiping") {
    // Stale swipe from a client that hasn't caught up yet — just return current state.
    const state = await getSessionState(db, id, role);
    return NextResponse.json(state);
  }

  const round = session.round;

  await db
    .from("swipes")
    .insert({ session_id: id, round, role, tmdb_id: tmdbId, media_type: mediaType, direction })
    .select()
    .maybeSingle();
  // Duplicate swipes (unique constraint) are ignored — idempotent by design.

  if (direction === "like") {
    const { data: partnerLike } = await db
      .from("swipes")
      .select("id")
      .eq("session_id", id)
      .eq("round", round)
      .eq("role", otherRole(role))
      .eq("tmdb_id", tmdbId)
      .eq("media_type", mediaType)
      .eq("direction", "like")
      .maybeSingle();

    if (partnerLike) {
      const { data: claimed } = await db
        .from("sessions")
        .update({
          status: "matched",
          matched_tmdb_id: tmdbId,
          matched_media_type: mediaType,
          matched_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("status", "swiping")
        .select("id")
        .maybeSingle();

      if (claimed) {
        (async () => {
          const { data: cached } = await db
            .from("title_cache")
            .select("data")
            .eq("tmdb_id", tmdbId)
            .eq("media_type", mediaType)
            .maybeSingle();
          if (!cached) return;
          const options = await refreshStreamingOptions(tmdbId, mediaType);
          await db
            .from("title_cache")
            .update({ data: { ...cached.data, streamingOptions: options }, fetched_at: new Date().toISOString() })
            .eq("tmdb_id", tmdbId)
            .eq("media_type", mediaType);
        })().catch((err) => console.error("Failed to refresh streaming options at match time", err));
      }

      const state = await getSessionState(db, id, role);
      return NextResponse.json(state);
    }
  }

  const { count: poolSize } = await db
    .from("title_pool")
    .select("id", { count: "exact", head: true })
    .eq("session_id", id)
    .eq("round", round);

  const { count: swipedCount } = await db
    .from("swipes")
    .select("id", { count: "exact", head: true })
    .eq("session_id", id)
    .eq("round", round)
    .eq("role", role);

  if (poolSize !== null && swipedCount !== null && swipedCount >= poolSize) {
    await db
      .from("participants")
      .update({ finished_round: round })
      .eq("session_id", id)
      .eq("role", role)
      .lt("finished_round", round);
  }

  const { data: participants } = await db
    .from("participants")
    .select("role, finished_round, preferences")
    .eq("session_id", id);

  const bothFinished = participants?.every((p) => p.finished_round >= round);

  if (bothFinished) {
    const a = participants!.find((p) => p.role === "A")!;
    const b = participants!.find((p) => p.role === "B")!;

    if (round === 1) {
      const { data: claimed } = await db
        .from("sessions")
        .update({ status: "generating_pool" })
        .eq("id", id)
        .eq("status", "swiping")
        .select("id")
        .maybeSingle();

      if (claimed) {
        await generateRound2Pool(
          db,
          id,
          a.preferences as Preferences,
          b.preferences as Preferences,
          session.last_brief as SearchBrief
        );
      }
    } else {
      const { data: claimed } = await db
        .from("sessions")
        .update({ status: "final_choice" })
        .eq("id", id)
        .eq("status", "swiping")
        .select("id")
        .maybeSingle();

      if (claimed) {
        const finalists = await computeFinalists(db, id);
        await db.from("sessions").update({ finalists }).eq("id", id);
      }
    }
  }

  const state = await getSessionState(db, id, role);
  return NextResponse.json(state);
}
