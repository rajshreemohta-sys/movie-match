import type { MediaType, SearchBrief } from "./types";

const TMDB_BASE = "https://api.themoviedb.org/3";

function tmdbHeaders() {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("Missing TMDB_API_KEY env var.");
  return {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

async function tmdbFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${TMDB_BASE}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url.toString(), { headers: tmdbHeaders() });
  if (!res.ok) {
    throw new Error(`TMDB ${path} failed: ${res.status} ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

const LANGUAGE_CODES: Record<string, string> = {
  hindi: "hi",
  english: "en",
  tamil: "ta",
  telugu: "te",
  kannada: "kn",
};

interface TmdbRawResult {
  id: number;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  overview: string;
  vote_average: number;
  genre_ids?: number[];
  popularity: number;
}

export interface TmdbCandidate {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  posterPath: string | null;
  overview: string;
  voteAverage: number;
  popularity: number;
}

function toCandidate(r: TmdbRawResult, mediaType: MediaType): TmdbCandidate {
  const dateStr = mediaType === "movie" ? r.release_date : r.first_air_date;
  return {
    tmdbId: r.id,
    mediaType,
    title: (mediaType === "movie" ? r.title : r.name) ?? "Untitled",
    year: dateStr ? Number(dateStr.slice(0, 4)) : null,
    posterPath: r.poster_path,
    overview: r.overview,
    voteAverage: r.vote_average,
    popularity: r.popularity,
  };
}

async function discover(
  mediaType: MediaType,
  opts: {
    language?: string;
    minRating: number;
    yearFrom: number;
    yearTo: number;
    genreIds?: number[];
  }
): Promise<TmdbCandidate[]> {
  const dateField = mediaType === "movie" ? "primary_release_date" : "first_air_date";
  const params: Record<string, string> = {
    sort_by: "popularity.desc",
    "vote_average.gte": String(Math.max(0, opts.minRating - 0.5)),
    "vote_count.gte": "50",
    [`${dateField}.gte`]: `${opts.yearFrom}-01-01`,
    [`${dateField}.lte`]: `${opts.yearTo}-12-31`,
    include_adult: "false",
  };
  if (opts.language) params.with_original_language = opts.language;
  // TMDB treats a comma-separated with_genres as AND (must match every genre); use
  // "|" for OR so a multi-genre brief broadens the search instead of narrowing it
  // to titles that are simultaneously all of those genres at once.
  if (opts.genreIds?.length) params.with_genres = opts.genreIds.join("|");

  const path = mediaType === "movie" ? "/discover/movie" : "/discover/tv";
  const data = await tmdbFetch<{ results: TmdbRawResult[] }>(path, params);
  return data.results.map((r) => toCandidate(r, mediaType));
}

async function searchByQuery(mediaType: MediaType, query: string): Promise<TmdbCandidate[]> {
  const path = mediaType === "movie" ? "/search/movie" : "/search/tv";
  const data = await tmdbFetch<{ results: TmdbRawResult[] }>(path, { query });
  return data.results.map((r) => toCandidate(r, mediaType));
}

let genreCache: { movie: Map<string, number>; tv: Map<string, number> } | null = null;

async function getGenreMap(mediaType: MediaType): Promise<Map<string, number>> {
  if (!genreCache) genreCache = { movie: new Map(), tv: new Map() };
  const cached = genreCache[mediaType];
  if (cached.size) return cached;
  const data = await tmdbFetch<{ genres: { id: number; name: string }[] }>(
    `/genre/${mediaType}/list`
  );
  for (const g of data.genres) cached.set(g.name.toLowerCase(), g.id);
  return cached;
}

async function resolveGenreIds(mediaType: MediaType, genreNames: string[]): Promise<number[]> {
  const map = await getGenreMap(mediaType);
  const ids: number[] = [];
  for (const name of genreNames) {
    const id = map.get(name.toLowerCase());
    if (id) ids.push(id);
  }
  return ids;
}

/**
 * Pull a broad candidate pool from TMDB matching the brief: one discover() call
 * per selected language (TMDB can't OR multiple with_original_language values),
 * plus free-text search queries for mood nuance, merged and deduped.
 */
export async function fetchCandidates(
  brief: SearchBrief,
  excludeTmdbIds: Set<number>,
  limit = 60
): Promise<TmdbCandidate[]> {
  const languages = brief.languages
    .map((l) => LANGUAGE_CODES[l])
    .filter((code): code is string => Boolean(code));

  const results: TmdbCandidate[] = [];
  const seen = new Set<number>();

  const addAll = (list: TmdbCandidate[]) => {
    for (const c of list) {
      const key = c.tmdbId * 10 + (c.mediaType === "movie" ? 0 : 1);
      if (seen.has(key) || excludeTmdbIds.has(c.tmdbId)) continue;
      seen.add(key);
      results.push(c);
    }
  };

  for (const mediaType of brief.mediaTypes) {
    const genreIds = await resolveGenreIds(mediaType, brief.genres);
    const langList = languages.length ? languages : [undefined];
    for (const language of langList) {
      try {
        const candidates = await discover(mediaType, {
          language,
          minRating: brief.minRating,
          yearFrom: brief.yearFrom,
          yearTo: brief.yearTo,
          genreIds,
        });
        addAll(candidates);
      } catch (err) {
        console.error("TMDB discover failed", mediaType, language, err);
      }
    }

    for (const query of brief.searchQueries.slice(0, 4)) {
      try {
        const candidates = await searchByQuery(mediaType, query);
        addAll(
          candidates.filter(
            (c) =>
              c.voteAverage >= brief.minRating - 1 &&
              (c.year ?? 0) >= brief.yearFrom &&
              (c.year ?? 9999) <= brief.yearTo
          )
        );
      } catch (err) {
        console.error("TMDB search failed", mediaType, query, err);
      }
    }
  }

  results.sort((a, b) => b.popularity - a.popularity || b.voteAverage - a.voteAverage);
  return results.slice(0, limit);
}

export interface TmdbDetails {
  runtime: number | null;
  genres: string[];
  imdbId: string | null;
  tagline?: string;
}

export async function fetchDetails(
  tmdbId: number,
  mediaType: MediaType
): Promise<TmdbDetails> {
  const path = mediaType === "movie" ? `/movie/${tmdbId}` : `/tv/${tmdbId}`;
  const data = await tmdbFetch<{
    runtime?: number;
    episode_run_time?: number[];
    genres: { name: string }[];
    external_ids?: { imdb_id: string | null };
    tagline?: string;
  }>(path, { append_to_response: "external_ids" });

  const runtime =
    mediaType === "movie" ? data.runtime ?? null : data.episode_run_time?.[0] ?? null;

  return {
    runtime: runtime ?? null,
    genres: data.genres.map((g) => g.name),
    imdbId: data.external_ids?.imdb_id ?? null,
    tagline: data.tagline,
  };
}

export function posterUrl(path: string | null, size: "w342" | "w500" | "original" = "w500") {
  return path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
}
