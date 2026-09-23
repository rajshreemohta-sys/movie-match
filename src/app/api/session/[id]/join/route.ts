import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getSessionState } from "@/lib/session";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = supabaseServer();

  const { data: session } = await db.from("sessions").select("id, status").eq("id", id).maybeSingle();
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const { data: existing } = await db
    .from("participants")
    .select("role")
    .eq("session_id", id)
    .eq("role", "B")
    .maybeSingle();

  if (!existing) {
    const { error } = await db.from("participants").insert({ session_id: id, role: "B" });
    // Ignore unique-violation (23505): a concurrent duplicate join request already
    // created this row, which is fine — joining is idempotent from the client's view.
    if (error && error.code !== "23505") {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (session.status === "waiting_for_b") {
      await db.from("sessions").update({ status: "collecting_preferences" }).eq("id", id);
    }
  }

  const state = await getSessionState(db, id, "B");
  return NextResponse.json(state);
}
