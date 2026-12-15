import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const grantId = String(body?.grantId || "");
  if (!grantId) {
    return NextResponse.json({ error: "grantId is required" }, { status: 400 });
  }

  // Uses user's RLS-enforced client: only target_member_id = auth.uid() can update!
  const { error } = await supabase
    .from("temp_view_grants")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", grantId)
    .eq("target_member_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ ok: true });
}
