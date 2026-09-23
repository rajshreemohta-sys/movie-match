"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "./supabase/client";
import type { Role, SessionState } from "./types";

export function useSessionState(sessionId: string, role: Role | null) {
  const [state, setState] = useState<SessionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetch = useCallback(async () => {
    try {
      const url = role
        ? `/api/session/${sessionId}?role=${role}`
        : `/api/session/${sessionId}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Session not found");
      const data = (await res.json()) as SessionState;
      setState(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load session");
    } finally {
      setLoading(false);
    }
  }, [sessionId, role]);

  const debouncedRefetch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(refetch, 150);
  }, [refetch]);

  useEffect(() => {
    // Initial fetch, then subscribe for external (Realtime) updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refetch();

    const channel = supabaseBrowser
      .channel(`session-${sessionId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` },
        debouncedRefetch
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participants", filter: `session_id=eq.${sessionId}` },
        debouncedRefetch
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [sessionId, refetch, debouncedRefetch]);

  return { state, loading, error, refetch };
}
