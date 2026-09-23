import { supabaseServer } from "./supabase/server";
import type { ParticipantState, Role, SessionState, SessionStatus, TitleData } from "./types";

type DB = ReturnType<typeof supabaseServer>;

export async function getSessionState(
  db: DB,
  sessionId: string,
  requestingRole?: Role
): Promise<SessionState | null> {
  const { data: session } = await db
    .from("sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session) return null;

  const { data: participants } = await db
    .from("participants")
    .select("*")
    .eq("session_id", sessionId);

  const buildParticipant = (role: Role): ParticipantState | null => {
    const row = participants?.find((p) => p.role === role);
    if (!row) return null;
    return {
      role,
      hasSubmittedPreferences: Boolean(row.submitted_at),
      hasFinishedRound: row.finished_round >= session.round,
      // Only reveal preferences to the participant themselves.
      preferences: requestingRole === role ? row.preferences : null,
    };
  };

  let matchedTitle: TitleData | null = null;
  if (session.matched_tmdb_id) {
    const { data: cached } = await db
      .from("title_cache")
      .select("data")
      .eq("tmdb_id", session.matched_tmdb_id)
      .eq("media_type", session.matched_media_type)
      .maybeSingle();
    matchedTitle = (cached?.data as TitleData) ?? null;
  }

  let rating: SessionState["rating"] = null;
  if (session.status === "completed") {
    const { data: ratingRow } = await db
      .from("ratings")
      .select("rating, notes")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    rating = ratingRow ? { rating: ratingRow.rating, notes: ratingRow.notes } : null;
  }

  return {
    id: session.id,
    status: session.status as SessionStatus,
    round: session.round,
    matchedTitle,
    participants: {
      A: buildParticipant("A"),
      B: buildParticipant("B"),
    },
    finalists: (session.finalists as TitleData[] | null) ?? undefined,
    proposedTitleId: session.proposed_tmdb_id ?? null,
    proposedBy: (session.proposed_by as Role | null) ?? null,
    rating,
  };
}
