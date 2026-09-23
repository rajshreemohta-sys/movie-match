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

  if (!role || !tmdbId || !mediaType) {
    return NextResponse.json({ error: "role, tmdbId and mediaType are required" }, { status: 400 });
  }

  const db = supabaseServer();

  const { data: session } = await db
    .from("sessions")
    .select("id, status, proposed_tmdb_id, proposed_media_type, proposed_by")
    .eq("id", id)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (session.status !== "final_choice") {
    const state = await getSessionState(db, id, role);
    return NextResponse.json(state);
  }

  const sameProposal =
    session.proposed_tmdb_id === tmdbId && session.proposed_media_type === mediaType;
  const otherPartnerAgreeing = sameProposal && session.proposed_by && session.proposed_by !== role;

  if (otherPartnerAgreeing) {
    await db
      .from("sessions")
      .update({
        status: "matched",
        matched_tmdb_id: tmdbId,
        matched_media_type: mediaType,
        matched_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("status", "final_choice");
  } else {
    await db
      .from("sessions")
      .update({ proposed_tmdb_id: tmdbId, proposed_media_type: mediaType, proposed_by: role })
      .eq("id", id);
  }

  const state = await getSessionState(db, id, role);
  return NextResponse.json(state);
}
