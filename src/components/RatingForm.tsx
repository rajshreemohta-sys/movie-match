"use client";

import { useState } from "react";
import { Button } from "./Button";
import type { TitleData } from "@/lib/types";

export function RatingForm({
  title,
  onSubmit,
  onSkip,
}: {
  title: TitleData;
  onSubmit: (rating: number, notes: string) => void;
  onSkip: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center animate-float-in">
      <div>
        <h1 className="text-2xl font-bold">How was {title.title}?</h1>
        <p className="text-muted text-sm mt-1">This helps us get better at picking for you two.</p>
      </div>

      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => setRating(n)}
            className={`text-4xl transition-transform active:scale-90 ${
              n <= rating ? "text-gold" : "text-border"
            }`}
            aria-label={`${n} stars`}
          >
            ★
          </button>
        ))}
      </div>

      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Any notes for next time? (optional)"
        rows={3}
        maxLength={280}
        className="w-full max-w-sm rounded-2xl bg-surface border border-border px-4 py-3 text-sm placeholder:text-muted/70 focus:outline-none focus:border-white/30 resize-none"
      />

      <div className="flex flex-col gap-3 w-full max-w-sm">
        <Button
          disabled={rating === 0 || submitting}
          onClick={async () => {
            setSubmitting(true);
            await onSubmit(rating, notes);
          }}
        >
          {submitting ? "Saving..." : "Submit rating"}
        </Button>
        <Button variant="ghost" onClick={onSkip}>
          Skip for now
        </Button>
      </div>
    </div>
  );
}
