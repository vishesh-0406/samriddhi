import Link from "next/link";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireUnlockedMember } from "@/lib/auth/session";
import { ReadOnlyBanner } from "@/components/ledger/ReadOnlyBanner";
import { InspectMemberTabs } from "@/components/ledger/InspectMemberTabs";
import {
  CurrentMember,
  Expense,
  SafeMemberProfile,
  SavingsEntry,
} from "@/types/samriddhi";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function InspectMemberPage({
  params,
}: {
  params: Promise<{ memberId: string }>;
}) {
  const { memberId: targetMemberId } = await params;
  const { userId, member } = await requireUnlockedMember();
  const supabase = await createClient();

  if (member.role_slot !== "me") {
    return (
      <div className="rounded-3xl border border-[#E7E5E0] bg-white p-6 text-center dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-600/10 text-rose-600 dark:text-rose-400">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
          Admin Inspection Only
        </h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Detailed cross-member inspection is restricted to the household admin.
        </p>
        <Link
          href="/household"
          className="mt-4 inline-flex rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-semibold text-white dark:bg-[#1F7A4D]"
        >
          Return to Household Overview
        </Link>
      </div>
    );
  }

  // Check active OTP grant using user's RLS-enforced client
  const { data: grant } = await supabase
    .from("temp_view_grants")
    .select("id, expires_at, revoked_at")
    .eq("viewer_id", userId)
    .eq("target_member_id", targetMemberId)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: profiles } = await supabase.rpc("get_household_member_profiles");
  const targetProfile = ((profiles || []) as SafeMemberProfile[]).find(
    (p) => p.id === targetMemberId
  );

  if (!grant || !targetProfile) {
    return (
      <div className="rounded-3xl border border-[#E7E5E0] bg-white p-6 text-center dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-600/10 text-rose-600 dark:text-rose-400">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
          OTP Access Required or Expired
        </h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          You do not have an active OTP grant to view this family member&apos;s detailed vault.
        </p>
        <Link
          href="/household"
          className="mt-4 inline-flex rounded-xl bg-[#0F5132] px-4 py-2 text-xs font-semibold text-white dark:bg-[#1F7A4D]"
        >
          Return to Household Overview
        </Link>
      </div>
    );
  }

  // Strictly enforces RLS: only returns rows while grant is active & unrevoked
  const [{ data: expenses }, { data: savings }] = await Promise.all([
    supabase
      .from("expenses")
      .select("*")
      .eq("member_id", targetMemberId)
      .order("spent_at", { ascending: false })
      .limit(200),
    supabase
      .from("savings_entries")
      .select("*")
      .eq("member_id", targetMemberId)
      .order("saved_at", { ascending: false })
      .limit(200),
  ]);

  const targetAsMember: CurrentMember = {
    ...targetProfile,
    email: "",
  };

  return (
    <div className="space-y-4 pb-6">
      <ReadOnlyBanner
        targetName={targetProfile.display_name}
        expiresAt={grant.expires_at}
      />

      <InspectMemberTabs
        targetMember={targetAsMember}
        expenses={(expenses || []) as Expense[]}
        savings={(savings || []) as SavingsEntry[]}
      />
    </div>
  );
}
