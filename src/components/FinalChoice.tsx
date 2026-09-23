"use client";

import { Poster } from "./Poster";
import type { Role, TitleData } from "@/lib/types";

export function FinalChoice({
  finalists,
  role,
  proposedTitleId,
  proposedBy,
  onPropose,
}: {
  finalists: TitleData[];
  role: Role;
  proposedTitleId: number | null | undefined;
  proposedBy: Role | null | undefined;
  onPropose: (title: TitleData) => void;
}) {
  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-8 pt-6 animate-float-in">
      <div className="text-center">
        <h1 className="text-2xl font-bold">No match yet — you decide together</h1>
        <p className="text-muted text-sm mt-1">
          Here are the top 5 titles from tonight, ranked by what you both responded to. Talk it
          over and tap the one you want to watch.
        </p>
      </div>

      {proposedTitleId && (
        <div className="rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-center">
          {proposedBy === role
            ? "You proposed a title — waiting for your partner to confirm."
            : "Your partner proposed a title below — tap it to agree."}
        </div>
      )}

      <div className="flex flex-col gap-4">
        {finalists.map((title) => {
          const isProposed = title.tmdbId === proposedTitleId;
          return (
            <button
              key={title.tmdbId}
              onClick={() => onPropose(title)}
              className={`flex gap-4 rounded-2xl border p-3 text-left transition-colors ${
                isProposed ? "border-gold bg-gold/10" : "border-border bg-surface hover:border-white/25"
              }`}
            >
              <Poster
                src={title.posterPath}
                title={title.title}
                className="h-28 w-20 flex-shrink-0 rounded-lg"
              />
              <div className="flex flex-col gap-1 min-w-0">
                <h3 className="font-semibold leading-snug line-clamp-2">
                  {title.title} {title.year && <span className="text-muted font-normal">({title.year})</span>}
                </h3>
                <div className="flex items-center gap-2 text-xs text-muted">
                  {title.imdbRating !== null && <span className="text-gold">★ {title.imdbRating.toFixed(1)}</span>}
                  {title.runtime && <span>{title.runtime} min</span>}
                </div>
                <p className="text-xs text-muted line-clamp-2">{title.overview}</p>
                <span className="mt-1 text-xs font-semibold text-accent-from">
                  {isProposed ? "Proposed ✓" : "Tap to propose →"}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
