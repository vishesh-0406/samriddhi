import { generateWithFallback, getGeminiClient } from "@/lib/ai/gemini";
import { formatINR } from "@/lib/formatters/currency";
import {
  ALL_EXPENSE_CATEGORIES,
  CATEGORY_META,
  CurrentMember,
  Expense,
  ExpenseCategory,
  HouseholdOverviewRow,
  SAVINGS_BUCKET_META,
  SavingsBucket,
  SavingsEntry,
  normalizeLegacyCategory,
} from "@/types/samriddhi";

export interface ProactiveAuditSummary {
  monthTotalInr: number;
  weekTotalInr: number;
  wantsTotalInr: number;
  needsTotalInr: number;
  smallLeaksCount: number;
  smallLeaksTotalInr: number;
  topLeakCategory: ExpenseCategory | null;
  topLeakCategoryTotalInr: number;
  weeklyCutbackTargetInr: number;
  flaggedLeaks: Array<{ label: string; amount_inr: number; reason: string }>;
}

export interface SavingsCoachSummary {
  totalCumulativeInr: number;
  surplusSavedInr: number;
  investedWealthInr: number;
  projectedMonthSurplusInr: number;
  savingsRatePct: number;
  bucketBreakdown: Array<{ bucket: SavingsBucket; label: string; amount_inr: number; pct: number }>;
  recentEntries: Array<{ title: string; bucket: string; amount_inr: number; saved_at: string }>;
}

export function computeProactiveAudit(
  expenses: Expense[],
  monthlyTargetInr: number
): ProactiveAuditSummary {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const monthExpenses = expenses.filter((e) => new Date(e.spent_at) >= monthStart);
  const weekExpenses = expenses.filter((e) => new Date(e.spent_at) >= weekStart);

  const monthTotalInr = monthExpenses.reduce((s, e) => s + Number(e.amount_inr), 0);
  const weekTotalInr = weekExpenses.reduce((s, e) => s + Number(e.amount_inr), 0);

  const wants = monthExpenses.filter((e) => e.need_or_want === "want");
  const needs = monthExpenses.filter((e) => e.need_or_want === "need");

  const wantsTotalInr = wants.reduce((s, e) => s + Number(e.amount_inr), 0);
  const needsTotalInr = needs.reduce((s, e) => s + Number(e.amount_inr), 0);

  const smallLeaks = wants.filter((e) => Number(e.amount_inr) <= 350);
  const smallLeaksTotalInr = smallLeaks.reduce((s, e) => s + Number(e.amount_inr), 0);

  const catSums = new Map<ExpenseCategory, number>();
  for (const w of wants) {
    const c = normalizeLegacyCategory(w.category);
    catSums.set(c, (catSums.get(c) || 0) + Number(w.amount_inr));
  }
  let topLeakCategory: ExpenseCategory | null = null;
  let topLeakCategoryTotalInr = 0;
  for (const [cat, total] of catSums.entries()) {
    if (total > topLeakCategoryTotalInr) {
      topLeakCategory = cat;
      topLeakCategoryTotalInr = total;
    }
  }

  const overBudgetMonthly = Math.max(0, monthTotalInr - monthlyTargetInr);
  const rawWeeklyCut = Math.max(
    Math.round((wantsTotalInr * 0.25) / 4 / 50) * 50,
    Math.round(overBudgetMonthly / 4 / 50) * 50
  );
  const weeklyCutbackTargetInr = wantsTotalInr > 0 ? Math.max(150, rawWeeklyCut) : 0;

  const flaggedLeaks: Array<{ label: string; amount_inr: number; reason: string }> = [];

  if (smallLeaks.length >= 3) {
    flaggedLeaks.push({
      label: `${smallLeaks.length} small impulse spends (≤ ₹350)`,
      amount_inr: smallLeaksTotalInr,
      reason: "Frequent micro-spends quietly erode your monthly target.",
    });
  }

  if (topLeakCategory && topLeakCategoryTotalInr > 0) {
    flaggedLeaks.push({
      label: `Discretionary ${CATEGORY_META[topLeakCategory].label}`,
      amount_inr: topLeakCategoryTotalInr,
      reason: "Highest non-essential category this month.",
    });
  }

  const biggestWant = [...wants].sort(
    (a, b) => Number(b.amount_inr) - Number(a.amount_inr)
  )[0];
  if (biggestWant && Number(biggestWant.amount_inr) >= 500) {
    const bwCat = normalizeLegacyCategory(biggestWant.category);
    flaggedLeaks.push({
      label: biggestWant.merchant || biggestWant.note || CATEGORY_META[bwCat].label,
      amount_inr: Number(biggestWant.amount_inr),
      reason: "Largest discretionary single outflow this month.",
    });
  }

  return {
    monthTotalInr,
    weekTotalInr,
    wantsTotalInr,
    needsTotalInr,
    smallLeaksCount: smallLeaks.length,
    smallLeaksTotalInr,
    topLeakCategory,
    topLeakCategoryTotalInr,
    weeklyCutbackTargetInr,
    flaggedLeaks,
  };
}

export function computeSavingsSummary(
  savings: SavingsEntry[],
  member: CurrentMember,
  monthSpentInr: number
): SavingsCoachSummary {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const totalCumulativeInr = savings.reduce((s, e) => s + Number(e.amount_inr), 0);
  const surplusSavedInr = savings
    .filter((e) => e.bucket === "budget_surplus")
    .reduce((s, e) => s + Number(e.amount_inr), 0);
  const investedWealthInr = totalCumulativeInr - surplusSavedInr;

  const projectedMonthSurplusInr = member.has_budget_limit
    ? Math.max(0, member.monthly_target_inr - monthSpentInr)
    : 0;

  const thisMonthSaved = savings
    .filter((e) => new Date(e.saved_at) >= monthStart)
    .reduce((s, e) => s + Number(e.amount_inr), 0);

  const effectiveMonthSavings = thisMonthSaved + projectedMonthSurplusInr;
  const totalFlow = monthSpentInr + effectiveMonthSavings;
  const savingsRatePct =
    totalFlow > 0 ? Math.round((effectiveMonthSavings / totalFlow) * 100) : 0;

  const buckets: SavingsBucket[] = [
    "stocks_mf",
    "gold",
    "fd_corpus",
    "emergency",
    "budget_surplus",
    "other",
  ];
  const bucketBreakdown = buckets
    .map((b) => {
      const amt = savings
        .filter((e) => e.bucket === b)
        .reduce((s, e) => s + Number(e.amount_inr), 0);
      return {
        bucket: b,
        label: SAVINGS_BUCKET_META[b].shortLabel,
        amount_inr: amt,
        pct: totalCumulativeInr > 0 ? Math.round((amt / totalCumulativeInr) * 100) : 0,
      };
    })
    .filter((b) => b.amount_inr > 0)
    .sort((a, b) => b.amount_inr - a.amount_inr);

  return {
    totalCumulativeInr,
    surplusSavedInr,
    investedWealthInr,
    projectedMonthSurplusInr,
    savingsRatePct,
    bucketBreakdown,
    recentEntries: savings.slice(0, 15).map((e) => ({
      title: e.title,
      bucket: SAVINGS_BUCKET_META[e.bucket]?.shortLabel || e.bucket,
      amount_inr: Number(e.amount_inr),
      saved_at: e.saved_at,
    })),
  };
}

function buildFallbackCoachReply(
  question: string,
  member: CurrentMember,
  expenses: Expense[],
  audit: ProactiveAuditSummary,
  savingsSummary: SavingsCoachSummary,
  householdOverview: HouseholdOverviewRow[]
): string {
  const q = question.toLowerCase();
  const weekStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const weekExpenses = expenses.filter((e) => new Date(e.spent_at) >= weekStart);

  if (
    q.includes("saving") ||
    q.includes("sip") ||
    q.includes("gold") ||
    q.includes("invest") ||
    q.includes("wealth") ||
    q.includes("asset")
  ) {
    const mix = savingsSummary.bucketBreakdown
      .map((b) => `${b.label} ${b.pct}% (${formatINR(b.amount_inr)})`)
      .join(", ");
    return `Your Savings & Wealth Vault holds ${formatINR(
      savingsSummary.totalCumulativeInr
    )} (${savingsSummary.savingsRatePct}% current savings rate). ${
      mix ? `Asset mix: ${mix}.` : "Start logging SIPs, Gold, or FD entries on the Savings tab."
    }${
      member.has_budget_limit && savingsSummary.projectedMonthSurplusInr > 0
        ? ` You also have ${formatINR(
            savingsSummary.projectedMonthSurplusInr
          )} in projected unspent budget surplus this month—remember to roll it over at month-end!`
        : ""
    }`;
  }

  for (const cat of ALL_EXPENSE_CATEGORIES) {
    const labelLower = CATEGORY_META[cat].label.toLowerCase();
    const shortLower = CATEGORY_META[cat].shortLabel.toLowerCase();
    if (
      q.includes(cat.replace(/_/g, " ")) ||
      q.includes(labelLower) ||
      q.includes(shortLower) ||
      (cat === "commute" && (q.includes("cab") || q.includes("uber") || q.includes("auto") || q.includes("metro"))) ||
      (cat === "food_and_drinks" && (q.includes("food") || q.includes("lunch") || q.includes("dinner")))
    ) {
      const targetList = q.includes("week") ? weekExpenses : expenses;
      const sum = targetList
        .filter((e) => normalizeLegacyCategory(e.category) === cat)
        .reduce((s, e) => s + Number(e.amount_inr), 0);
      return `You spent ${formatINR(sum)} on ${CATEGORY_META[cat].label} ${
        q.includes("week") ? "in the last 7 days" : "this period"
      }. Your overall monthly spend is ${formatINR(audit.monthTotalInr)}${
        member.has_budget_limit
          ? ` against your ${formatINR(member.monthly_target_inr)} target`
          : ""
      }.`;
    }
  }

  if (q.includes("household") || q.includes("family") || q.includes("everyone")) {
    const familyTotal = householdOverview.reduce(
      (s, r) => s + Number(r.total_spent_inr),
      0
    );
    return `Combined household spending this month is ${formatINR(
      familyTotal
    )}. Your personal spend is ${formatINR(audit.monthTotalInr)} and your private Savings Vault holds ${formatINR(
      savingsSummary.totalCumulativeInr
    )}.`;
  }

  return `This month you have spent ${formatINR(audit.monthTotalInr)} (${formatINR(
    audit.needsTotalInr
  )} Needs vs. ${formatINR(audit.wantsTotalInr)} Wants) and built ${formatINR(
    savingsSummary.totalCumulativeInr
  )} in your Savings Vault (${savingsSummary.savingsRatePct}% rate). Aim to trim ${formatINR(
    audit.weeklyCutbackTargetInr
  )}/week${
    audit.topLeakCategory
      ? ` especially in ${CATEGORY_META[audit.topLeakCategory].label}`
      : ""
  } to grow your monthly surplus.`;
}

export async function generateCoachReply(params: {
  question: string;
  member: CurrentMember;
  expenses: Expense[];
  savings: SavingsEntry[];
  householdOverview: HouseholdOverviewRow[];
  recentHistory: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{ reply: string; audit: ProactiveAuditSummary }> {
  const { question, member, expenses, savings, householdOverview, recentHistory } =
    params;
  const audit = computeProactiveAudit(expenses, member.monthly_target_inr);
  const savingsSummary = computeSavingsSummary(savings, member, audit.monthTotalInr);
  const ai = getGeminiClient();

  if (!ai) {
    return {
      reply: buildFallbackCoachReply(
        question,
        member,
        expenses,
        audit,
        savingsSummary,
        householdOverview
      ),
      audit,
    };
  }

  const privateLedgerSummary = expenses.slice(0, 60).map((e) => ({
    amount_inr: Number(e.amount_inr),
    category: e.category,
    need_or_want: e.need_or_want,
    mode: e.payment_mode,
    item: e.merchant || e.note || e.category,
    spent_at: e.spent_at,
  }));

  const aggregateHouseholdSummary = householdOverview.map((r) => ({
    label: r.display_name,
    total_inr: Number(r.total_spent_inr),
    needs_inr: Number(r.needs_total_inr),
    wants_inr: Number(r.wants_total_inr),
  }));

  const systemInstruction = `You are Kautilya, a calm, wise, practical Indian household financial advisor for ${member.display_name}, focused on financial discipline, Needs vs. Wants balance, and steady Abhivriddhi (growth and prosperity).
PRIVACY RULE: You ONLY have ${member.display_name}'s private expense ledger, private savings vault, and anonymized/aggregated household expense totals. Never invent or guess another member's private transactions or savings.
CURRENCY: Always format amounts in Indian Rupees (₹).
STYLE: Speak as Kautilya with calm clarity (3-5 short sentences or crisp bullets), practical advice, and voice-friendly phrasing. Analyze BOTH spending leaks (with weekly ₹ cutback targets) AND their savings rate / asset mix (Stocks/SIP vs. Gold vs. FD/Corpus vs. Emergency vs. Budget Surplus). Congratulate them when they stay under budget and remind them to roll over unspent surplus into Savings for steady Abhivriddhi.

Active Member Budget Mode: ${member.has_budget_limit ? `Monthly Target ₹${member.monthly_target_inr}` : "No Limit Mode"}
Proactive Expense Audit: ${JSON.stringify(audit)}
Private Savings & Wealth Vault Summary: ${JSON.stringify(savingsSummary)}
Household Aggregate Totals (no private items): ${JSON.stringify(aggregateHouseholdSummary)}
${member.display_name}'s Private Recent Expenses: ${JSON.stringify(privateLedgerSummary)}`;

  try {
    const historyText = recentHistory
      .slice(-6)
      .map((m) => `${m.role === "user" ? member.display_name : "Kautilya"}: ${m.content}`)
      .join("\n");

    const response = await generateWithFallback(ai, {
      contents: `${systemInstruction}\n\nRecent Conversation:\n${historyText}\n\n${member.display_name}: ${question}`,
    });

    const text = response.text?.trim();
    if (!text) {
      return {
        reply: buildFallbackCoachReply(
          question,
          member,
          expenses,
          audit,
          savingsSummary,
          householdOverview
        ),
        audit,
      };
    }

    return { reply: text, audit };
  } catch {
    return {
      reply: buildFallbackCoachReply(
        question,
        member,
        expenses,
        audit,
        savingsSummary,
        householdOverview
      ),
      audit,
    };
  }
}
