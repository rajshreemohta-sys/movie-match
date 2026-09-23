import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getSessionState } from "@/lib/session";
import type { Role } from "@/lib/types";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const role = (req.nextUrl.searchParams.get("role") as Role | null) ?? undefined;

  const db = supabaseServer();
  const state = await getSessionState(db, id, role ?? undefined);

  if (!state) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  return NextResponse.json(state);
}
