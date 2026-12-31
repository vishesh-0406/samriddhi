import { redirect } from "next/navigation";
import { getAuthAndMemberState } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const preferredRegion = "bom1";

export default async function RootPage() {
  const state = await getAuthAndMemberState();

  if (!state.user) {
    redirect("/login");
  }

  if (!state.member || !state.hasPin || !state.isPinUnlocked) {
    redirect("/pin");
  }

  redirect("/ledger");
}
