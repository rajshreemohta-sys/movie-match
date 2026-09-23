import { supabaseServer } from "./supabase/server";
import { generateInitialBrief, refineBriefForRound2 } from "./gemini";
import { buildTitlePool, assignSwipeOrder } from "./pool";
import { fetchCoupleHistory } from "./history";
import type { Preferences, SearchBrief, TitleData } from "./types";

type DB = ReturnType<typeof supabaseServer>;

async function insertPoolRows(
  db: DB,
  sessionId: string,
  round: number,
  titles: TitleData[]
) {
  const rows = assignSwipeOrder(titles);
  if (!rows.length) return;
  // Idempotent: a retry after a partial failure (rows inserted but the final status
  // update didn't land) must not accumulate stale titles alongside the fresh batch.
  await db.from("title_pool").delete().eq("session_id", sessionId).eq("round", round);
  await db.from("title_pool").insert(
    rows.map((r) => ({
      session_id: sessionId,
      round,
      tmdb_id: r.tmdbId,
      media_type: r.mediaType,
      data: r.data,
      order_a: r.orderA,
      order_b: r.orderB,
    }))
  );
}

/**
 * Caller must already have atomically flipped the session to "generating_pool"
 * (e.g. via a conditional update) before calling this, to avoid two concurrent
 * requests both kicking off Gemini/TMDB/RapidAPI calls for the same round.
 *
 * On failure, reverts the session to "pool_failed" (rather than leaving it stuck
 * on "generating_pool" forever) so the client can offer a retry — see
 * /api/session/[id]/retry-pool.
 */
export async function generateRound1Pool(
  db: DB,
  sessionId: string,
  coupleId: string,
  prefsA: Preferences,
  prefsB: Preferences
) {
  try {
    const history = await fetchCoupleHistory(coupleId, sessionId);
    const brief = await generateInitialBrief(prefsA, prefsB, history);
    const titles = await buildTitlePool(brief, new Set());

    if (titles.length === 0) {
      throw new Error("No titles matched the combined preferences — nothing to swipe on.");
    }

    await insertPoolRows(db, sessionId, 1, titles);

    await db
      .from("sessions")
      .update({ status: "swiping", round: 1, last_brief: brief })
      .eq("id", sessionId);
  } catch (err) {
    console.error("generateRound1Pool failed", err);
    await db.from("sessions").update({ status: "pool_failed" }).eq("id", sessionId);
    throw err;
  }
}

/** See note on generateRound1Pool re: caller must atomically claim the transition first. */
export async function generateRound2Pool(
  db: DB,
  sessionId: string,
  prefsA: Preferences,
  prefsB: Preferences,
  previousBrief: SearchBrief
) {
  try {
    const { data: pastPool } = await db
      .from("title_pool")
      .select("tmdb_id, data")
      .eq("session_id", sessionId)
      .eq("round", 1);

    const excludeIds = new Set((pastPool ?? []).map((p) => p.tmdb_id));

    const { data: likeSwipes } = await db
      .from("swipes")
      .select("role, tmdb_id")
      .eq("session_id", sessionId)
      .eq("round", 1)
      .eq("direction", "like");

    const likedByA = (pastPool ?? [])
      .filter((p) => likeSwipes?.some((s) => s.role === "A" && s.tmdb_id === p.tmdb_id))
      .map((p) => p.data as TitleData);
    const likedByB = (pastPool ?? [])
      .filter((p) => likeSwipes?.some((s) => s.role === "B" && s.tmdb_id === p.tmdb_id))
      .map((p) => p.data as TitleData);

    const brief = await refineBriefForRound2(previousBrief, prefsA, prefsB, likedByA, likedByB);
    const titles = await buildTitlePool(brief, excludeIds);

    if (titles.length === 0) {
      throw new Error("No titles matched the combined preferences — nothing to swipe on.");
    }

    await insertPoolRows(db, sessionId, 2, titles);

    await db
      .from("sessions")
      .update({ status: "swiping", round: 2, last_brief: brief })
      .eq("id", sessionId);
  } catch (err) {
    console.error("generateRound2Pool failed", err);
    await db.from("sessions").update({ status: "pool_failed" }).eq("id", sessionId);
    throw err;
  }
}

export interface ScoredTitle {
  title: TitleData;
  score: number;
}

/** Top 5 titles across both rounds by combined right-swipe score, tie-broken by rating. */
export async function computeFinalists(db: DB, sessionId: string): Promise<TitleData[]> {
  const { data: pool } = await db
    .from("title_pool")
    .select("tmdb_id, media_type, data")
    .eq("session_id", sessionId);

  const { data: likes } = await db
    .from("swipes")
    .select("role, tmdb_id, media_type")
    .eq("session_id", sessionId)
    .eq("direction", "like");

  const seen = new Map<string, TitleData>();
  for (const row of pool ?? []) {
    seen.set(`${row.tmdb_id}:${row.media_type}`, row.data as TitleData);
  }

  const scores = new Map<string, number>();
  for (const like of likes ?? []) {
    const key = `${like.tmdb_id}:${like.media_type}`;
    scores.set(key, (scores.get(key) ?? 0) + 1);
  }

  const scored: ScoredTitle[] = Array.from(scores.entries())
    .map(([key, score]) => ({ title: seen.get(key), score }))
    .filter((s): s is ScoredTitle => Boolean(s.title));

  scored.sort((a, b) => b.score - a.score || (b.title.imdbRating ?? 0) - (a.title.imdbRating ?? 0));

  return scored.slice(0, 5).map((s) => s.title);
}
