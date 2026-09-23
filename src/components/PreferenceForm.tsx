"use client";

import { useState } from "react";
import { Chip } from "./Chip";
import { Button } from "./Button";
import type { ContentType, Era, Language, MinRating, Mood, Preferences } from "@/lib/types";

const MOODS: { value: Mood; label: string }[] = [
  { value: "light_fun", label: "Light & fun" },
  { value: "intense_gripping", label: "Intense & gripping" },
  { value: "scary", label: "Scary" },
  { value: "romantic", label: "Romantic" },
  { value: "other", label: "Other" },
];

const LANGUAGES: { value: Language; label: string }[] = [
  { value: "hindi", label: "Hindi" },
  { value: "english", label: "English" },
  { value: "tamil", label: "Tamil" },
  { value: "telugu", label: "Telugu" },
  { value: "kannada", label: "Kannada" },
  { value: "any", label: "Any" },
];

const CONTENT_TYPES: { value: ContentType; label: string }[] = [
  { value: "movies_only", label: "Movies only" },
  { value: "include_series", label: "Include series" },
];

const RATINGS: MinRating[] = [6, 7, 8, 9];

const ERAS: { value: Era; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "classic", label: "Classic (pre-2000)" },
  { value: "2000_2020", label: "2000–2020" },
  { value: "recent", label: "Recent (2021–2026)" },
];

function toggleMulti<T>(list: T[], value: T, anyValue: T | null): T[] {
  if (anyValue !== null) {
    if (value === anyValue) return [anyValue];
    const withoutAny = list.filter((v) => v !== anyValue);
    return withoutAny.includes(value)
      ? withoutAny.filter((v) => v !== value)
      : [...withoutAny, value];
  }
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

const emptyPrefs: Preferences = {
  moods: [],
  moodText: "",
  languages: [],
  contentType: "movies_only",
  minRating: 6,
  eras: [],
};

export function PreferenceForm({
  partnerLabel,
  onSubmit,
  submitting,
}: {
  partnerLabel: string;
  onSubmit: (prefs: Preferences) => void;
  submitting: boolean;
}) {
  const [prefs, setPrefs] = useState<Preferences>(emptyPrefs);

  const canSubmit = prefs.moods.length > 0 && prefs.languages.length > 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit(prefs);
      }}
      className="w-full max-w-lg mx-auto flex flex-col gap-8 animate-float-in"
    >
      <div>
        <h1 className="text-2xl font-bold">{partnerLabel}, what&apos;s your mood?</h1>
        <p className="text-muted text-sm mt-1">
          Your partner won&apos;t see these answers — we&apos;ll find something you both like.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Mood</h2>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((m) => (
            <Chip
              key={m.value}
              selected={prefs.moods.includes(m.value)}
              onClick={() => setPrefs((p) => ({ ...p, moods: toggleMulti(p.moods, m.value, null) }))}
            >
              {m.label}
            </Chip>
          ))}
        </div>
        <textarea
          value={prefs.moodText}
          onChange={(e) => setPrefs((p) => ({ ...p, moodText: e.target.value }))}
          placeholder="Describe what you're in the mood for tonight (optional)"
          rows={2}
          maxLength={280}
          className="w-full rounded-2xl bg-surface border border-border px-4 py-3 text-sm placeholder:text-muted/70 focus:outline-none focus:border-white/30 resize-none"
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Language</h2>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((l) => (
            <Chip
              key={l.value}
              selected={prefs.languages.includes(l.value)}
              onClick={() =>
                setPrefs((p) => ({ ...p, languages: toggleMulti(p.languages, l.value, "any") }))
              }
            >
              {l.label}
            </Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Content type</h2>
        <div className="flex flex-wrap gap-2">
          {CONTENT_TYPES.map((c) => (
            <Chip
              key={c.value}
              selected={prefs.contentType === c.value}
              onClick={() => setPrefs((p) => ({ ...p, contentType: c.value }))}
            >
              {c.label}
            </Chip>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">
          Minimum IMDb rating
        </h2>
        <div className="flex flex-wrap gap-2 items-center">
          {RATINGS.map((r) => (
            <Chip key={r} selected={prefs.minRating === r} onClick={() => setPrefs((p) => ({ ...p, minRating: r }))}>
              {r}+
            </Chip>
          ))}
          {prefs.minRating === 9 && (
            <span className="text-xs text-gold">very few titles</span>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-muted uppercase tracking-wide">Era</h2>
        <div className="flex flex-wrap gap-2">
          {ERAS.map((e) => (
            <Chip
              key={e.value}
              selected={prefs.eras.includes(e.value)}
              onClick={() => setPrefs((p) => ({ ...p, eras: toggleMulti(p.eras, e.value, "any") }))}
            >
              {e.label}
            </Chip>
          ))}
        </div>
      </section>

      <Button type="submit" disabled={!canSubmit || submitting} className="w-full mt-2">
        {submitting ? "Saving..." : "I'm ready"}
      </Button>
    </form>
  );
}
