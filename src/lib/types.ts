export type Role = "A" | "B";

export type Mood = "light_fun" | "intense_gripping" | "scary" | "romantic" | "other";

export type Language = "hindi" | "english" | "tamil" | "telugu" | "kannada" | "any";

export type ContentType = "movies_only" | "include_series";

export type MinRating = 6 | 7 | 8 | 9;

export type Era = "any" | "classic" | "2000_2020" | "recent";

export interface Preferences {
  moods: Mood[];
  moodText: string;
  languages: Language[];
  contentType: ContentType;
  minRating: MinRating;
  eras: Era[];
}

export type MediaType = "movie" | "tv";

export interface StreamingOption {
  service: string;
  serviceName: string;
  link: string;
  type: string; // subscription, rent, buy, free
  logo?: string;
}

export interface TitleData {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  posterPath: string | null;
  overview: string;
  tagline?: string;
  runtime: number | null;
  genres: string[];
  imdbId: string | null;
  imdbRating: number | null;
  streamingOptions: StreamingOption[];
}

export type SessionStatus =
  | "waiting_for_b"
  | "collecting_preferences"
  | "generating_pool"
  | "pool_failed"
  | "swiping"
  | "round_transition"
  | "matched"
  | "final_choice"
  | "completed";

export interface SessionState {
  id: string;
  status: SessionStatus;
  round: number;
  matchedTitle: TitleData | null;
  participants: {
    A: ParticipantState | null;
    B: ParticipantState | null;
  };
  finalists?: TitleData[];
  proposedTitleId?: number | null;
  proposedBy?: Role | null;
  rating?: { rating: number; notes: string | null } | null;
}

export interface ParticipantState {
  role: Role;
  hasSubmittedPreferences: boolean;
  hasFinishedRound: boolean;
  preferences: Preferences | null;
}

export interface PoolCard {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  year: number | null;
  posterPath: string | null;
  overview: string;
  runtime: number | null;
  imdbRating: number | null;
}

export interface SearchBrief {
  genres: string[];
  keywords: string[];
  moodSummary: string;
  languages: string[];
  minRating: number;
  yearFrom: number;
  yearTo: number;
  mediaTypes: MediaType[];
  searchQueries: string[];
}
