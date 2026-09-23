"use client";

import { useEffect, useState } from "react";
import { Button } from "./Button";
import { Poster } from "./Poster";
import type { TitleData } from "@/lib/types";

const CONFETTI_COLORS = ["#ff3d77", "#ff8a3d", "#3ddc84", "#ffc857", "#7c5cff"];

interface ConfettiPiece {
  id: number;
  left: number;
  color: string;
  delay: number;
  duration: number;
  size: number;
}

function Confetti() {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);

  useEffect(() => {
    // Randomized confetti layout is inherently non-deterministic — generated
    // once after mount rather than during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPieces(
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: Math.random() * 0.6,
        duration: 2.2 + Math.random() * 1.4,
        size: 6 + Math.random() * 6,
      }))
    );
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece rounded-sm"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 1.6,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

export function MatchReveal({
  title,
  onRateClick,
}: {
  title: TitleData;
  onRateClick: () => void;
}) {
  return (
    <div className="relative flex flex-1 flex-col items-center gap-6 px-5 pb-10 pt-8 text-center">
      <Confetti />

      <div className="animate-pop-in">
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold">It&apos;s a match</p>
        <h1 className="mt-1 text-3xl font-black gradient-text">You&apos;re both in.</h1>
      </div>

      <div className="w-full max-w-xs animate-pop-in" style={{ animationDelay: "0.1s" }}>
        <div className="overflow-hidden rounded-3xl border border-border shadow-2xl aspect-[2/3]">
          <Poster src={title.posterPath} title={title.title} className="w-full h-full" />
        </div>
      </div>

      <div className="flex flex-col gap-2 animate-float-in" style={{ animationDelay: "0.2s" }}>
        <h2 className="text-2xl font-bold">
          {title.title} {title.year && <span className="text-muted font-normal">({title.year})</span>}
        </h2>
        <div className="flex items-center justify-center gap-3 text-sm text-muted flex-wrap">
          {title.imdbRating !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 font-semibold text-gold">
              ★ {title.imdbRating.toFixed(1)}
            </span>
          )}
          {title.runtime && <span>{title.runtime} min</span>}
          {title.genres.length > 0 && <span>{title.genres.join(" · ")}</span>}
        </div>
        <p className="max-w-sm text-sm text-muted">{title.overview}</p>
      </div>

      <div className="w-full max-w-sm flex flex-col gap-3 animate-float-in" style={{ animationDelay: "0.3s" }}>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
          Watch it now in India
        </h3>
        {title.streamingOptions.length > 0 ? (
          <div className="flex flex-col gap-2">
            {title.streamingOptions.map((opt) => (
              <a
                key={`${opt.service}-${opt.type}`}
                href={opt.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3 text-left hover:border-white/30 transition-colors"
              >
                <span className="font-semibold">{opt.serviceName}</span>
                <span className="text-xs text-muted capitalize">{opt.type} →</span>
              </a>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted rounded-2xl border border-border bg-surface px-4 py-3">
            Not currently streaming in India — worth checking back, or grab it on disc/rent.
          </p>
        )}
      </div>

      <Button variant="secondary" onClick={onRateClick} className="mt-2">
        We watched it — rate it
      </Button>
    </div>
  );
}
