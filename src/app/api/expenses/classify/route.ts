import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { classifyNeedOrWant, fallbackParseExpense } from "@/lib/ai/expense-parser";
import { ExpenseCategory, normalizeLegacyCategory } from "@/types/samriddhi";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  let category: ExpenseCategory = normalizeLegacyCategory(body?.category);
  const note = body?.note ? String(body.note) : null;
  const amountInr = Number(body?.amount_inr) || 0;

  // If logged under miscellaneous with a clear educational/snack note, auto-promote canonical category
  if (category === "miscellaneous" && note) {
    const inferred = fallbackParseExpense(`${amountInr || 100} ${note}`);
    if (
      inferred &&
      (inferred.category === "education" || inferred.category === "food_and_drinks")
    ) {
      category = inferred.category;
    }
  }

  const need_or_want = await classifyNeedOrWant(category, note, amountInr);
  return NextResponse.json({ need_or_want, category });
}
