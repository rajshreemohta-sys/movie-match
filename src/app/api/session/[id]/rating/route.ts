import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getSessionState } from "@/lib/session";
import type { MediaType, Role } from "@/lib/types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const role: Role | undefined = body?.role;
  const tmdbId: number | undefined = body?.tmdbId;
  const mediaType: MediaType | undefined = body?.mediaType;
  const rating: number | undefined = body?.rating;
  const notes: string | undefined = body?.notes;

  if (!tmdbId || !mediaType || !rating || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "tmdbId, mediaType and rating (1-5) are required" }, { status: 400 });
  }

  const db = supabaseServer();

  const { error } = await db.from("ratings").insert({
    session_id: id,
    tmdb_id: tmdbId,
    media_type: mediaType,
    rating,
    notes: notes ?? null,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await db.from("sessions").update({ status: "completed" }).eq("id", id);

  const state = await getSessionState(db, id, role);
  return NextResponse.json(state);
}
