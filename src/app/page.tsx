"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { getStoredCoupleId, storeCoupleId, storeRole } from "@/lib/session-client";

export default function Home() {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startSession = async () => {
    setStarting(true);
    setError(null);
    try {
      const coupleId = getStoredCoupleId();
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(coupleId ? { coupleId } : {}),
      });
      if (!res.ok) throw new Error("Could not start a session");
      const data = await res.json();
      storeRole(data.sessionId, "A");
      storeCoupleId(data.coupleId);
      router.push(`/session/${data.sessionId}`);
    } catch {
      setError("Something went wrong starting your session. Try again.");
      setStarting(false);
    }
  };

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-16 text-center">
      <div className="flex flex-col gap-4 max-w-md animate-float-in">
        <p className="text-xs font-bold uppercase tracking-[0.35em] text-muted">Movie night, decided</p>
        <h1 className="text-4xl font-black leading-tight">
          Stop scrolling. <span className="gradient-text">Stop arguing.</span>
        </h1>
        <p className="text-muted text-base">
          You each set your mood, swipe through the same 30 picks, and the moment you both like
          something — it&apos;s a match, with exactly where to watch it tonight.
        </p>
      </div>

      <Button onClick={startSession} disabled={starting} className="px-10 py-4 text-base">
        {starting ? "Setting up..." : "Start match night"}
      </Button>

      {error && <p className="text-sm text-pass">{error}</p>}

      <p className="text-xs text-muted max-w-xs">
        You&apos;ll get a QR code to share with your partner so they can join from their phone.
      </p>
    </main>
  );
}
