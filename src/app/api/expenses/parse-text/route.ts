import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseNaturalExpense } from "@/lib/ai/expense-parser";

export const preferredRegion = "bom1";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const text = String(body?.text || "").trim();
  if (!text) {
    return NextResponse.json({ error: "Please enter or speak an expense." }, { status: 400 });
  }

  const parsed = await parseNaturalExpense(text, new Date());
  if (!parsed) {
    return NextResponse.json(
      { error: "Could not detect an amount. Try e.g. '180 lunch' or '500 fuel UPI'." },
      { status: 422 }
    );
  }

  return NextResponse.json({ parsed });
}
