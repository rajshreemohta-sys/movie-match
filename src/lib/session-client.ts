"use client";

import type { Role } from "./types";

const COUPLE_ID_KEY = "movie-matchmaker:coupleId";
const roleKey = (sessionId: string) => `movie-matchmaker:role:${sessionId}`;

export function getStoredCoupleId(): string | null {
  try {
    return localStorage.getItem(COUPLE_ID_KEY);
  } catch {
    return null;
  }
}

export function storeCoupleId(coupleId: string) {
  try {
    localStorage.setItem(COUPLE_ID_KEY, coupleId);
  } catch {
    // ignore (private browsing, etc.)
  }
}

export function getStoredRole(sessionId: string): Role | null {
  try {
    return (localStorage.getItem(roleKey(sessionId)) as Role | null) ?? null;
  } catch {
    return null;
  }
}

export function storeRole(sessionId: string, role: Role) {
  try {
    localStorage.setItem(roleKey(sessionId), role);
  } catch {
    // ignore
  }
}
