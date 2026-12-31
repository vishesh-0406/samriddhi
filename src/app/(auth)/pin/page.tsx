import { redirect } from "next/navigation";
import { getAuthAndMemberState } from "@/lib/auth/session";
import { PinClientGate } from "@/components/auth/PinClientGate";
import { ROLE_SLOT_META } from "@/types/samriddhi";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const preferredRegion = "bom1";

export default async function PinPage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>;
}) {
  const [params, state] = await Promise.all([
    searchParams,
    getAuthAndMemberState(),
  ]);

  if (!state.user) {
    redirect("/login");
  }

  const isResetMode = params?.reset === "1";

  if (state.isPinUnlocked && !isResetMode) {
    redirect("/ledger");
  }

  return (
    <PinClientGate
      userEmail={state.user.email || ""}
      needsSlotClaim={!state.member}
      needsPinSetup={!state.hasPin}
      memberName={state.member?.display_name}
      roleLabel={state.member ? ROLE_SLOT_META[state.member.role_slot].label : undefined}
      isResetMode={isResetMode}
    />
  );
}
