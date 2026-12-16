import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@/lib/supabase/server";
import { parseReceiptImage } from "@/lib/ai/expense-parser";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Image file is required." }, { status: 400 });
  }

  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Only image files are supported." }, { status: 400 });
  }

  if (file.size > 6 * 1024 * 1024) {
    return NextResponse.json({ error: "Image must be under 6 MB." }, { status: 400 });
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const base64 = buffer.toString("base64");

  const parsed = await parseReceiptImage(base64, file.type);

  // Upload privately under {user.id}/{uuid}.{ext} respecting Storage RLS
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const storagePath = `${user.id}/${crypto.randomUUID()}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from("receipts")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (!parsed) {
    return NextResponse.json(
      {
        error:
          "AI receipt extraction unavailable (check GEMINI_API_KEY) or unreadable image. You can still enter the amount manually.",
        receipt_path: uploadErr ? null : storagePath,
      },
      { status: 422 }
    );
  }

  return NextResponse.json({
    parsed,
    receipt_path: uploadErr ? null : storagePath,
  });
}
