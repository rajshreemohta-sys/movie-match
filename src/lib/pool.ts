import { fetchCandidates } from "./tmdb";
import { enrichTitle } from "./streaming";
import type { SearchBrief, TitleData } from "./types";

function shuffledIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Build a pool of up to `size` enriched titles for a brief, excluding tmdb ids
 * already seen this session. Enrichment (IMDb rating + India streaming links)
 * happens for a slightly larger candidate set first, since the true IMDb rating
 * can knock some TMDB candidates below the couple's minimum.
 */
export async function buildTitlePool(
  brief: SearchBrief,
  excludeTmdbIds: Set<number>,
  size = 30
): Promise<TitleData[]> {
  const candidates = await fetchCandidates(brief, excludeTmdbIds, size + 20);

  const enriched: TitleData[] = [];
  const batchSize = 8;
  for (let i = 0; i < candidates.length && enriched.length < size + 5; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map((c) => enrichTitle(c).catch(() => null))
    );
    for (const r of results) {
      if (r && r.imdbRating !== null && r.imdbRating >= brief.minRating) {
        enriched.push(r);
      }
    }
  }

  return enriched.slice(0, size);
}

export interface PoolRow {
  tmdbId: number;
  mediaType: TitleData["mediaType"];
  data: TitleData;
  orderA: number;
  orderB: number;
}

export function assignSwipeOrder(titles: TitleData[]): PoolRow[] {
  const orderA = shuffledIndices(titles.length);
  const orderB = shuffledIndices(titles.length);
  return titles.map((data, i) => ({
    tmdbId: data.tmdbId,
    mediaType: data.mediaType,
    data,
    orderA: orderA[i],
    orderB: orderB[i],
  }));
}
