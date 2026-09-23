"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { WaitingScreen } from "@/components/WaitingScreen";
import { getStoredRole, storeRole } from "@/lib/session-client";

export default function JoinPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const existingRole = getStoredRole(id);
    if (existingRole) {
      router.replace(`/session/${id}`);
      return;
    }

    fetch(`/api/session/${id}/join`, { method: "POST" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Session not found or already full");
        storeRole(id, "B");
        router.replace(`/session/${id}`);
      })
      .catch(() => setError("This invite link isn't valid, or the session already has two people in it."));
  }, [id, router]);

  if (error) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="text-xl font-semibold">Couldn&apos;t join</h1>
        <p className="text-muted text-sm max-w-xs">{error}</p>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col">
      <WaitingScreen title="Joining your partner's session..." />
    </main>
  );
}
