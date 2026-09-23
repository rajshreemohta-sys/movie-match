"use client";

import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { SwipeCard } from "./SwipeCard";
import { WaitingScreen } from "./WaitingScreen";
import { Button } from "./Button";
import type { MediaType, Role, TitleData } from "@/lib/types";

export function SwipeDeck({
  sessionId,
  role,
  round,
  onDeckFinished,
}: {
  sessionId: string;
  role: Role;
  round: number;
  onDeckFinished: () => void;
}) {
  const [titles, setTitles] = useState<TitleData[] | null>(null);
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    // Resetting local deck state to sync with a new round fetched from the server.
    /* eslint-disable react-hooks/set-state-in-effect */
    setTitles(null);
    setIndex(0);
    setFinished(false);
    /* eslint-enable react-hooks/set-state-in-effect */

    fetch(`/api/session/${sessionId}/pool?role=${role}&round=${round}`)
      .then((res) => res.json())
      .then((data: { titles: TitleData[]; swipedTmdbIds: number[] }) => {
        const swiped = new Set(data.swipedTmdbIds);
        const remaining = data.titles.filter((t) => !swiped.has(t.tmdbId));
        setTitles(remaining);
        if (remaining.length === 0 && data.titles.length > 0) {
          setFinished(true);
          onDeckFinished();
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, role, round]);

  const submitSwipe = async (title: TitleData, direction: "like" | "pass") => {
    setIndex((i) => i + 1);
    await fetch(`/api/session/${sessionId}/swipe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role,
        tmdbId: title.tmdbId,
        mediaType: title.mediaType as MediaType,
        direction,
      }),
    });
  };

  useEffect(() => {
    if (titles && index >= titles.length && titles.length > 0 && !finished) {
      // Derived from index/titles reaching the end of the deck — syncing local
      // "finished" flag and notifying the parent to refetch session state.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFinished(true);
      onDeckFinished();
    }
  }, [index, titles, finished, onDeckFinished]);

  if (!titles) {
    return <WaitingScreen title="Shuffling the deck..." />;
  }

  if (finished) {
    return (
      <WaitingScreen
        title="You're through the deck!"
        subtitle="Hang tight while your partner finishes swiping — we'll show a match the instant you both like the same thing."
      />
    );
  }

  const visible = titles.slice(index, index + 3);

  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-6 px-4 pb-6 pt-2">
      <div className="flex items-center justify-between w-full max-w-sm text-xs text-muted">
        <span>Round {round}</span>
        <span>
          {index + 1} / {titles.length}
        </span>
      </div>

      <div className="relative w-full max-w-sm aspect-[2/3]">
        <AnimatePresence>
          {visible.map((title, i) => (
            <SwipeCard
              key={title.tmdbId}
              title={title}
              isTop={i === 0}
              stackIndex={i}
              onSwiped={(direction) => submitSwipe(title, direction)}
            />
          ))}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-6">
        <Button
          variant="secondary"
          className="h-14 w-14 rounded-full !p-0 text-2xl text-pass"
          onClick={() => visible[0] && submitSwipe(visible[0], "pass")}
          aria-label="Pass"
        >
          ✕
        </Button>
        <Button
          variant="secondary"
          className="h-14 w-14 rounded-full !p-0 text-2xl text-like"
          onClick={() => visible[0] && submitSwipe(visible[0], "like")}
          aria-label="Like"
        >
          ♥
        </Button>
      </div>
    </div>
  );
}
