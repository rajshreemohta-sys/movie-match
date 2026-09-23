import { supabaseServer } from "./supabase/server";
import type { TitleData } from "./types";

export interface CoupleHistory {
  lovedTitles: { title: string; genres: string[]; rating: number | null }[];
  passedGenres: string[];
}

/**
 * Look back across this couple's past sessions (linked by couple_id, persisted
 * client-side across visits from Partner A's device) to bias future recommendations
 * toward what they've actually enjoyed together vs. what they thought they'd enjoy.
 */
export async function fetchCoupleHistory(
  coupleId: string,
  excludeSessionId: string
): Promise<CoupleHistory> {
  const db = supabaseServer();

  const { data: pastSessions } = await db
    .from("sessions")
    .select("id, matched_tmdb_id, matched_media_type")
    .eq("couple_id", coupleId)
    .neq("id", excludeSessionId)
    .not("matched_tmdb_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(10);

  const lovedTitles: CoupleHistory["lovedTitles"] = [];
  const passedGenres: string[] = [];

  if (pastSessions?.length) {
    const sessionIds = pastSessions.map((s) => s.id);

    const { data: ratings } = await db
      .from("ratings")
      .select("session_id, tmdb_id, media_type, rating")
      .in("session_id", sessionIds);

    for (const session of pastSessions) {
      const rating = ratings?.find(
        (r) => r.session_id === session.id && r.tmdb_id === session.matched_tmdb_id
      );
      if (rating && rating.rating < 3) continue; // didn't actually enjoy it

      const { data: cached } = await db
        .from("title_cache")
        .select("data")
        .eq("tmdb_id", session.matched_tmdb_id)
        .eq("media_type", session.matched_media_type)
        .maybeSingle();

      if (cached) {
        const title = cached.data as TitleData;
        lovedTitles.push({
          title: title.title,
          genres: title.genres,
          rating: rating?.rating ?? null,
        });
      }
    }
  }

  return { lovedTitles, passedGenres };
}
