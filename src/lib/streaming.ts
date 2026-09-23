import { supabaseServer } from "./supabase/server";
import { fetchDetails, posterUrl } from "./tmdb";
import type { MediaType, StreamingOption, TitleData } from "./types";
import type { TmdbCandidate } from "./tmdb";

// "Streaming Availability" API by movie-of-the-night, via RapidAPI.
// Verified against official docs: https://docs.movieofthenight.com/resource/shows
const RAPIDAPI_HOST = "streaming-availability.p.rapidapi.com";
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

interface RapidServiceInfo {
  id: string;
  name: string;
}

interface RapidStreamingOption {
  service: RapidServiceInfo;
  type: string;
  link: string;
}

interface RapidShowResponse {
  imdbId?: string;
  rating?: number; // 0-100 scale
  streamingOptions?: Record<string, RapidStreamingOption[]>;
}

async function fetchFromRapidApi(
  tmdbId: number,
  mediaType: MediaType
): Promise<{ imdbId: string | null; imdbRating: number | null; streamingOptions: StreamingOption[] }> {
  const key = process.env.RAPIDAPI_KEY;
  if (!key) throw new Error("Missing RAPIDAPI_KEY env var.");

  // Per docs: TMDB movie ids are looked up as "movie/<id>", series as "tv/<id>".
  const idSegment = `${mediaType === "movie" ? "movie" : "tv"}/${tmdbId}`;
  const url = `https://${RAPIDAPI_HOST}/shows/${idSegment}?country=in`;

  const res = await fetch(url, {
    headers: {
      "x-rapidapi-key": key,
      "x-rapidapi-host": RAPIDAPI_HOST,
    },
  });

  if (!res.ok) {
    return { imdbId: null, imdbRating: null, streamingOptions: [] };
  }

  const data = (await res.json()) as RapidShowResponse;
  const inOptions = data.streamingOptions?.in ?? [];

  return {
    imdbId: data.imdbId ?? null,
    imdbRating: typeof data.rating === "number" ? Math.round(data.rating) / 10 : null,
    streamingOptions: inOptions.map((o) => ({
      service: o.service.id,
      serviceName: o.service.name,
      link: o.link,
      type: o.type,
    })),
  };
}

/**
 * Enrich a TMDB candidate with IMDb rating + current India streaming availability.
 * Cached in `title_cache` (shared across all sessions) to keep RapidAPI usage low.
 */
export async function enrichTitle(candidate: TmdbCandidate): Promise<TitleData> {
  const db = supabaseServer();
  const { data: cached } = await db
    .from("title_cache")
    .select("data, fetched_at")
    .eq("tmdb_id", candidate.tmdbId)
    .eq("media_type", candidate.mediaType)
    .maybeSingle();

  const isFresh =
    cached && Date.now() - new Date(cached.fetched_at).getTime() < CACHE_TTL_MS;

  if (isFresh) {
    return cached.data as TitleData;
  }

  const [details, streaming] = await Promise.all([
    fetchDetails(candidate.tmdbId, candidate.mediaType),
    fetchFromRapidApi(candidate.tmdbId, candidate.mediaType).catch(() => ({
      imdbId: null,
      imdbRating: null,
      streamingOptions: [] as StreamingOption[],
    })),
  ]);

  const titleData: TitleData = {
    tmdbId: candidate.tmdbId,
    mediaType: candidate.mediaType,
    title: candidate.title,
    year: candidate.year,
    posterPath: posterUrl(candidate.posterPath),
    overview: candidate.overview,
    tagline: details.tagline,
    runtime: details.runtime,
    genres: details.genres,
    imdbId: streaming.imdbId ?? details.imdbId,
    // Prefer TMDB's vote_average over RapidAPI's own "rating" field. RapidAPI's score
    // is an internal composite ("calculated from multiple sources" per its docs), not
    // the actual IMDb.com rating, and it runs noticeably low for Bollywood/regional
    // titles (e.g. 3 Idiots: RapidAPI 7.2 vs real IMDb 8.4 vs TMDB 8.0 — TMDB tracks
    // much closer to real IMDb consensus). Fall back to RapidAPI only when TMDB has
    // no votes at all for a title.
    imdbRating: candidate.voteAverage > 0 ? candidate.voteAverage : streaming.imdbRating,
    streamingOptions: streaming.streamingOptions,
  };

  await db.from("title_cache").upsert({
    tmdb_id: candidate.tmdbId,
    media_type: candidate.mediaType,
    data: titleData,
    fetched_at: new Date().toISOString(),
  });

  return titleData;
}

/**
 * Refresh just the streaming availability for a title at match time, so the
 * links shown are as close to "right now" as the cache TTL allows.
 */
export async function refreshStreamingOptions(
  tmdbId: number,
  mediaType: MediaType
): Promise<StreamingOption[]> {
  const streaming = await fetchFromRapidApi(tmdbId, mediaType);
  return streaming.streamingOptions;
}
