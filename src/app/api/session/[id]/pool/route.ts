import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import type { Role, TitleData } from "@/lib/types";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const role = req.nextUrl.searchParams.get("role") as Role | null;
  const round = Number(req.nextUrl.searchParams.get("round") ?? "1");

  if (role !== "A" && role !== "B") {
    return NextResponse.json({ error: "role must be A or B" }, { status: 400 });
  }

  const db = supabaseServer();
  const orderCol = role === "A" ? "order_a" : "order_b";

  const { data, error } = await db
    .from("title_pool")
    .select(`data, ${orderCol}`)
    .eq("session_id", id)
    .eq("round", round)
    .order(orderCol, { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const titles: TitleData[] = (data ?? []).map((row) => row.data as TitleData);

  const { data: swipes } = await db
    .from("swipes")
    .select("tmdb_id")
    .eq("session_id", id)
    .eq("round", round)
    .eq("role", role);

  const swipedTmdbIds = (swipes ?? []).map((s) => s.tmdb_id);

  return NextResponse.json({ titles, swipedTmdbIds });
}
