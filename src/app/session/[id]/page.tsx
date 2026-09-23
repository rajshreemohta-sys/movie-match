"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSessionState } from "@/lib/useSessionState";
import { getStoredRole } from "@/lib/session-client";
import { Button } from "@/components/Button";
import { PreferenceForm } from "@/components/PreferenceForm";
import { QRShare } from "@/components/QRShare";
import { WaitingScreen } from "@/components/WaitingScreen";
import { SwipeDeck } from "@/components/SwipeDeck";
import { MatchReveal } from "@/components/MatchReveal";
import { FinalChoice } from "@/components/FinalChoice";
import { RatingForm } from "@/components/RatingForm";
import type { Preferences, Role, TitleData } from "@/lib/types";

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [role, setRole] = useState<Role | null | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [wantsToRate, setWantsToRate] = useState(false);

  useEffect(() => {
    const stored = getStoredRole(id);
    if (!stored) {
      router.replace(`/join/${id}`);
      return;
    }
    // Reading localStorage is reading an external system, not derivable from props/state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRole(stored);
  }, [id, router]);

  const { state, loading, error, refetch } = useSessionState(id, role ?? null);

  const joinUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/join/${id}`;
  }, [id]);

  if (role === undefined || loading) {
    return (
      <main className="flex flex-1 flex-col">
        <WaitingScreen title="Loading your session..." />
      </main>
    );
  }

  if (error || !state || !role) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-xl font-semibold">Session not found</h1>
        <p className="text-muted text-sm">This link may have expired.</p>
      </main>
    );
  }

  const me = state.participants[role];
  const partnerRole: Role = role === "A" ? "B" : "A";
  const partner = state.participants[partnerRole];

  const submitPreferences = async (preferences: Preferences) => {
    setSubmitting(true);
    await fetch(`/api/session/${id}/preferences`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, preferences }),
    });
    setSubmitting(false);
    refetch();
  };

  const retryPool = async () => {
    setSubmitting(true);
    await fetch(`/api/session/${id}/retry-pool`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    setSubmitting(false);
    refetch();
  };

  const proposeFinalist = async (title: TitleData) => {
    await fetch(`/api/session/${id}/finalize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, tmdbId: title.tmdbId, mediaType: title.mediaType }),
    });
    refetch();
  };

  const submitRating = async (rating: number, notes: string) => {
    const title = state.matchedTitle;
    if (!title) return;
    await fetch(`/api/session/${id}/rating`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role, tmdbId: title.tmdbId, mediaType: title.mediaType, rating, notes }),
    });
    refetch();
  };

  // --- Preference collection phase ---
  if (!me?.hasSubmittedPreferences) {
    return (
      <main className="flex flex-1 flex-col px-4 py-8">
        <PreferenceForm
          partnerLabel={role === "A" ? "Partner A" : "Partner B"}
          onSubmit={submitPreferences}
          submitting={submitting}
        />
      </main>
    );
  }

  // A has submitted but B hasn't joined yet — share the QR / link.
  if (role === "A" && !partner) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-10 text-center">
        <div>
          <h1 className="text-xl font-bold">You&apos;re set. Bring your partner in.</h1>
          <p className="text-muted text-sm mt-1">
            Have them scan this, or send them the link — they&apos;ll land right in this session.
          </p>
        </div>
        <QRShare joinUrl={joinUrl} />
      </main>
    );
  }

  // Both connected, waiting on the other partner's preferences.
  if (!partner?.hasSubmittedPreferences) {
    return (
      <main className="flex flex-1 flex-col">
        <WaitingScreen
          title="Waiting on your partner"
          subtitle="They're setting their mood for tonight. This'll only take a second."
        />
      </main>
    );
  }

  if (state.status === "pool_failed") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-xl font-semibold">Couldn&apos;t find your picks</h1>
        <p className="text-muted text-sm max-w-xs">
          Either something went wrong reaching a recommendation service, or your combined
          preferences were too narrow to find any matching titles. Give it another try — if it
          keeps happening, try a lower minimum rating or an extra language next time.
        </p>
        <Button onClick={retryPool} disabled={submitting}>
          {submitting ? "Retrying..." : "Try again"}
        </Button>
      </main>
    );
  }

  // Both submitted — building/refining the pool.
  if (state.status === "generating_pool") {
    const isRound2 = me.hasFinishedRound && partner.hasFinishedRound;
    return (
      <main className="flex flex-1 flex-col">
        <WaitingScreen
          title={isRound2 ? "No match yet — adjusting the picks" : "Finding movies you'll both love"}
          subtitle={
            isRound2
              ? "Leaning into what you both actually swiped right on."
              : "Reading your moods and pulling 30 titles from TMDB, streaming in India right now."
          }
        />
      </main>
    );
  }

  if (state.status === "swiping") {
    return (
      <main className="flex flex-1 flex-col">
        <SwipeDeck sessionId={id} role={role} round={state.round} onDeckFinished={refetch} />
      </main>
    );
  }

  if (state.status === "matched" && state.matchedTitle) {
    if (wantsToRate) {
      return (
        <main className="flex flex-1 flex-col">
          <RatingForm title={state.matchedTitle} onSubmit={submitRating} onSkip={() => setWantsToRate(false)} />
        </main>
      );
    }
    return (
      <main className="flex flex-1 flex-col">
        <MatchReveal title={state.matchedTitle} onRateClick={() => setWantsToRate(true)} />
      </main>
    );
  }

  if (state.status === "final_choice" && state.finalists) {
    return (
      <main className="flex flex-1 flex-col">
        <FinalChoice
          finalists={state.finalists}
          role={role}
          proposedTitleId={state.proposedTitleId}
          proposedBy={state.proposedBy}
          onPropose={proposeFinalist}
        />
      </main>
    );
  }

  if (state.status === "completed") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-2xl font-bold gradient-text">Enjoy the movie 🎬</h1>
        {state.rating && (
          <p className="text-muted text-sm">
            You rated it {state.rating.rating}/5{state.rating.notes ? ` — "${state.rating.notes}"` : ""}
          </p>
        )}
        <p className="text-muted text-sm">Come back anytime — we&apos;ll remember what you both liked.</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col">
      <WaitingScreen title="Getting things ready..." />
    </main>
  );
}
