import { z } from "zod";
import type { Preferences, SearchBrief, TitleData } from "./types";

const GEMINI_MODEL = "gemini-3.6-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

function apiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Missing GEMINI_API_KEY env var.");
  return key;
}

const briefSchema = z.object({
  genres: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  moodSummary: z.string().default(""),
  languages: z.array(z.string()).default([]),
  minRating: z.number().default(6),
  yearFrom: z.number().default(1950),
  yearTo: z.number().default(2026),
  mediaTypes: z.array(z.enum(["movie", "tv"])).default(["movie"]),
  searchQueries: z.array(z.string()).default([]),
});

function extractJson(text: string): unknown {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object found in Gemini response.");
  return JSON.parse(match[0]);
}

function eraYearRange(eras: Preferences["eras"]): { from: number; to: number } | null {
  if (!eras.length || eras.includes("any")) return null;
  let from = 2026;
  let to = 1900;
  for (const era of eras) {
    if (era === "classic") {
      from = Math.min(from, 1900);
      to = Math.max(to, 1999);
    } else if (era === "2000_2020") {
      from = Math.min(from, 2000);
      to = Math.max(to, 2020);
    } else if (era === "recent") {
      from = Math.min(from, 2021);
      to = Math.max(to, 2026);
    }
  }
  return { from, to };
}

interface CoupleHistory {
  lovedTitles: { title: string; genres: string[]; rating: number | null }[];
  passedGenres: string[];
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

async function askGemini(prompt: string): Promise<SearchBrief> {
  const res = await fetch(`${GEMINI_URL}?key=${apiKey()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini request failed: ${res.status} ${await res.text()}`);
  }

  const data = (await res.json()) as GeminiResponse;
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("\n") ?? "";

  const parsed = briefSchema.parse(extractJson(text));
  return parsed;
}

const BRIEF_INSTRUCTIONS = `You are helping build a movie/TV search brief for two people who need to agree
on ONE title to watch tonight, streaming in India. You will be given both partners'
structured preferences and free-text mood descriptions.

Merge both partners' preferences into a single brief that captures what would satisfy
BOTH people, not just an average. Pay special attention to the free-text mood
descriptions — they carry nuance the checkboxes miss (e.g. "something that doesn't
need too much brainpower" or "not a tearjerker tonight").

Respond with ONLY a JSON object, no prose, in this exact shape:
{
  "genres": string[],           // TMDB-style genre names, e.g. "Comedy", "Thriller"
  "keywords": string[],         // thematic keywords/tropes, e.g. "heist", "slow burn"
  "moodSummary": string,        // one sentence capturing the shared vibe
  "languages": string[],        // one or more of: hindi, english, tamil, telugu, kannada
  "minRating": number,          // the stricter of the two partners' minimum IMDb rating
  "yearFrom": number,
  "yearTo": number,
  "mediaTypes": string[],       // "movie" and/or "tv"
  "searchQueries": string[]     // up to 5 short search phrases to run against TMDB search
}`;

export async function generateInitialBrief(
  prefsA: Preferences,
  prefsB: Preferences,
  history?: CoupleHistory
): Promise<SearchBrief> {
  const yearRangeA = eraYearRange(prefsA.eras);
  const yearRangeB = eraYearRange(prefsB.eras);

  const historyBlock = history?.lovedTitles.length
    ? `\nThis couple's past watch history (use it to bias taste, don't restrict to it):
Loved together: ${history.lovedTitles
        .map((t) => `${t.title} (${t.genres.join("/")}, rated ${t.rating ?? "n/a"}/5)`)
        .join("; ")}
Genres that tend to fall flat for them: ${history.passedGenres.join(", ") || "none noted"}`
    : "";

  const prompt = `${BRIEF_INSTRUCTIONS}

Partner A preferences:
${JSON.stringify(prefsA, null, 2)}
${yearRangeA ? `Partner A era constraint: ${yearRangeA.from}-${yearRangeA.to}` : ""}

Partner B preferences:
${JSON.stringify(prefsB, null, 2)}
${yearRangeB ? `Partner B era constraint: ${yearRangeB.from}-${yearRangeB.to}` : ""}
${historyBlock}

Content type: both must respect the stricter choice if either selected "Movies only".`;

  const brief = await askGemini(prompt);

  if (prefsA.contentType === "movies_only" || prefsB.contentType === "movies_only") {
    brief.mediaTypes = ["movie"];
  }

  // Use the user's own stricter choice, never Gemini's guess — Gemini can (and did, in
  // testing) suggest a higher bar than either partner actually asked for, which would
  // silently override their explicit selection and over-narrow the search.
  brief.minRating = Math.max(prefsA.minRating, prefsB.minRating);

  return brief;
}

export async function refineBriefForRound2(
  previousBrief: SearchBrief,
  prefsA: Preferences,
  prefsB: Preferences,
  likedByA: TitleData[],
  likedByB: TitleData[]
): Promise<SearchBrief> {
  const prompt = `${BRIEF_INSTRUCTIONS}

Round 1 produced no match. Here is the previous brief:
${JSON.stringify(previousBrief, null, 2)}

Partner A swiped right (liked) on: ${likedByA.map((t) => `${t.title} (${t.genres.join("/")})`).join("; ") || "nothing"}
Partner B swiped right (liked) on: ${likedByB.map((t) => `${t.title} (${t.genres.join("/")})`).join("; ") || "nothing"}

Original preferences still apply:
Partner A: ${JSON.stringify(prefsA)}
Partner B: ${JSON.stringify(prefsB)}

Lean the new brief toward the genres/keywords/tone that both partners' right-swipes
suggest they respond to, while still respecting both partners' hard constraints
(language, content type, minimum rating). This is the last chance before we fall
back to a static shortlist, so widen the net slightly rather than narrowing it.`;

  const brief = await askGemini(prompt);
  if (prefsA.contentType === "movies_only" || prefsB.contentType === "movies_only") {
    brief.mediaTypes = ["movie"];
  }
  // See note in generateInitialBrief: never let Gemini's guess override the user's own choice.
  brief.minRating = Math.max(prefsA.minRating, prefsB.minRating);
  return brief;
}
