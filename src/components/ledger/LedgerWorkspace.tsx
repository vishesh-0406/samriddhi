"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Infinity as InfinityIcon, Loader2, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CATEGORY_META,
  CurrentMember,
  Expense,
  ExpenseCategory,
  NeedOrWant,
  PaymentMode,
  normalizeLegacyCategory,
} from "@/types/samriddhi";
import {
  formatINR,
  getDaysAgoISO,
  getISTDayKey,
  getISTMonthKey,
  getTodayISTDayKey,
} from "@/lib/formatters/currency";
import { DayGroupedFeed } from "@/components/ledger/DayGroupedFeed";
import { DateNavigator } from "@/components/ledger/DateNavigator";
import { QuickLogBar } from "@/components/logging/QuickLogBar";
import { computeTopSixCategories } from "@/components/logging/PresetCategoryChips";
import { NumpadDrawer } from "@/components/logging/NumpadDrawer";
import { ReceiptUploader } from "@/components/logging/ReceiptUploader";
import { EditExpenseDrawer } from "@/components/ledger/EditExpenseDrawer";

interface LedgerWorkspaceProps {
  member: CurrentMember;
  initialExpenses: Expense[];
}

const EXPENSE_LIST_COLUMNS =
  "id, household_id, member_id, amount_inr, category, need_or_want, payment_mode, merchant, note, spent_at, created_at, updated_at";

export function LedgerWorkspace({
  member,
  initialExpenses,
}: LedgerWorkspaceProps) {
  const router = useRouter();
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [pendingQuickLogs, setPendingQuickLogs] = useState<Array<{ id: string; text: string }>>([]);
  const [numpadCategory, setNumpadCategory] = useState<ExpenseCategory | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [savingNumpad, setSavingNumpad] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    tone: "success" | "error";
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mutationVersionRef = useRef(0);

  const showToast = useCallback(
    (text: string, tone: "success" | "error" = "success") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ text, tone });
      toastTimerRef.current = setTimeout(() => setToast(null), 2800);
    },
    []
  );

  // Always hydrate fresh expenses from Postgres on mount so prefetched router payloads never show stale ₹0
  useEffect(() => {
    let active = true;
    const fetchVersion = mutationVersionRef.current;
    const supabase = createClient();
    const windowStart = getDaysAgoISO(180);

    supabase
      .from("expenses")
      .select(EXPENSE_LIST_COLUMNS)
      .eq("member_id", member.id)
      .gte("spent_at", windowStart)
      .order("spent_at", { ascending: false })
      .limit(400)
      .then(({ data, error }) => {
        if (active && !error && data && mutationVersionRef.current === fetchVersion) {
          setExpenses(data as Expense[]);
        }
      });

    return () => {
      active = false;
    };
  }, [member.id]);

  const topSixCategories = useMemo(
    () => computeTopSixCategories(expenses),
    [expenses]
  );

  const activeDayKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const e of expenses) {
      keys.add(getISTDayKey(e.spent_at));
    }
    return keys;
  }, [expenses]);

  const currentMonthKey = getTodayISTDayKey().slice(0, 7);
  const currentMonthExpenses = useMemo(
    () => expenses.filter((e) => getISTMonthKey(e.spent_at) === currentMonthKey),
    [expenses, currentMonthKey]
  );

  const monthTotal = currentMonthExpenses.reduce(
    (sum, e) => sum + Number(e.amount_inr),
    0
  );
  const needsTotal = currentMonthExpenses
    .filter((e) => e.need_or_want === "need")
    .reduce((sum, e) => sum + Number(e.amount_inr), 0);
  const wantsTotal = currentMonthExpenses
    .filter((e) => e.need_or_want === "want")
    .reduce((sum, e) => sum + Number(e.amount_inr), 0);
  const dayOfMonth = Math.max(1, new Date().getDate());
  const dailyBurnRate = monthTotal / dayOfMonth;

  const remaining = Math.max(0, member.monthly_target_inr - monthTotal);
  const pct = Math.min(
    100,
    Math.round((monthTotal / Math.max(1, member.monthly_target_inr)) * 100)
  );

  const refineNeedOrWantInBackground = async (
    expenseId: string,
    category: ExpenseCategory,
    note: string | null,
    amountInr: number,
    initialClass: NeedOrWant
  ) => {
    try {
      const res = await fetch("/api/expenses/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, note, amount_inr: amountInr }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const classified = data?.need_or_want as NeedOrWant | undefined;
      const promotedCat = data?.category
        ? normalizeLegacyCategory(data.category)
        : category;
      if (
        (classified && classified !== initialClass) ||
        promotedCat !== category
      ) {
        const nextNW = classified || initialClass;
        const supabase = createClient();
        const { error } = await supabase
          .from("expenses")
          .update({ need_or_want: nextNW, category: promotedCat })
          .eq("id", expenseId);
        if (!error) {
          mutationVersionRef.current += 1;
          setExpenses((prev) =>
            prev.map((item) =>
              item.id === expenseId
                ? { ...item, need_or_want: nextNW, category: promotedCat }
                : item
            )
          );
          router.refresh();
        }
      }
    } catch {
      // keep initial heuristic classification if offline
    }
  };

  const insertExpense = async (payload: {
    amount_inr: number;
    category: ExpenseCategory;
    need_or_want?: NeedOrWant;
    payment_mode: PaymentMode;
    merchant?: string | null;
    note?: string | null;
    raw_input?: string | null;
    receipt_path?: string | null;
    spent_at?: string | null;
    autoClassifyNote?: boolean;
  }): Promise<boolean> => {
    const canonicalCat = normalizeLegacyCategory(payload.category);
    const initialNeedOrWant: NeedOrWant =
      payload.need_or_want ||
      CATEGORY_META[canonicalCat]?.defaultNeedOrWant ||
      "need";

    mutationVersionRef.current += 1;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("expenses")
      .insert({
        household_id: member.household_id,
        member_id: member.id,
        amount_inr: payload.amount_inr,
        category: canonicalCat,
        need_or_want: initialNeedOrWant,
        payment_mode: payload.payment_mode,
        merchant: payload.merchant || null,
        note: payload.note || null,
        raw_input: payload.raw_input || null,
        receipt_path: payload.receipt_path || null,
        spent_at: payload.spent_at || new Date().toISOString(),
      })
      .select(EXPENSE_LIST_COLUMNS)
      .single();

    if (error || !data) {
      showToast(error?.message || "Failed to log expense", "error");
      return false;
    }

    const inserted = data as Expense;
    setExpenses((prev) =>
      [inserted, ...prev].sort(
        (a, b) =>
          new Date(b.spent_at).getTime() - new Date(a.spent_at).getTime()
      )
    );
    // If filtered to an older date, return to All or jump to inserted day so user sees it immediately
    if (selectedDateKey && selectedDateKey !== getISTDayKey(inserted.spent_at)) {
      setSelectedDateKey(null);
    }
    showToast(`Logged ${formatINR(payload.amount_inr, true)}`, "success");
    router.refresh();

    if (payload.autoClassifyNote && payload.note) {
      void refineNeedOrWantInBackground(
        inserted.id,
        canonicalCat,
        payload.note,
        payload.amount_inr,
        initialNeedOrWant
      );
    }
    return true;
  };

  const handleQuickLogPhrase = async (text: string): Promise<boolean> => {
    const tempId = `pending-${Date.now()}`;
    setPendingQuickLogs((prev) => [{ id: tempId, text }, ...prev]);

    try {
      const res = await fetch("/api/expenses/parse-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok || !data.parsed) {
        showToast(data.error || "Could not understand expense phrase", "error");
        return false;
      }

      return await insertExpense({
        amount_inr: data.parsed.amount_inr,
        category: data.parsed.category,
        need_or_want: data.parsed.need_or_want,
        payment_mode: data.parsed.payment_mode,
        merchant: data.parsed.merchant,
        note: data.parsed.note,
        spent_at: data.parsed.spent_at,
        raw_input: text,
      });
    } catch {
      showToast("Network error while logging expense", "error");
      return false;
    } finally {
      setPendingQuickLogs((prev) => prev.filter((p) => p.id !== tempId));
    }
  };

  const handleUpdateCategory = async (id: string, category: ExpenseCategory) => {
    const canonicalCat = normalizeLegacyCategory(category);
    const target = expenses.find((item) => item.id === id);
    const defaultNW = CATEGORY_META[canonicalCat]?.defaultNeedOrWant || "need";

    mutationVersionRef.current += 1;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("expenses")
      .update({ category: canonicalCat, need_or_want: defaultNW })
      .eq("id", id)
      .select(EXPENSE_LIST_COLUMNS)
      .single();

    if (error || !data) {
      showToast(error?.message || "Failed to update category", "error");
      return;
    }
    const updated = data as Expense;
    setExpenses((prev) =>
      prev.map((item) => (item.id === id ? updated : item))
    );
    showToast(`Updated to ${CATEGORY_META[canonicalCat].label}`, "success");
    router.refresh();

    if (target?.note) {
      void refineNeedOrWantInBackground(
        id,
        canonicalCat,
        target.note,
        Number(target.amount_inr),
        defaultNW
      );
    }
  };

  const handleSaveFullEdit = async (
    id: string,
    payload: {
      amount_inr: number;
      category: ExpenseCategory;
      payment_mode: PaymentMode;
      merchant: string | null;
      note: string | null;
      spent_at: string;
    }
  ) => {
    setSavingEdit(true);
    try {
      const canonicalCat = normalizeLegacyCategory(payload.category);
      let needOrWant: NeedOrWant =
        CATEGORY_META[canonicalCat]?.defaultNeedOrWant || "need";

      try {
        const clsRes = await fetch("/api/expenses/classify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: canonicalCat,
            note: payload.note || payload.merchant,
            amount_inr: payload.amount_inr,
          }),
        });
        if (clsRes.ok) {
          const clsData = await clsRes.json();
          if (clsData?.need_or_want === "need" || clsData?.need_or_want === "want") {
            needOrWant = clsData.need_or_want;
          }
        }
      } catch {
        // fallback to category default
      }

      mutationVersionRef.current += 1;
      const supabase = createClient();
      const { data, error } = await supabase
        .from("expenses")
        .update({
          amount_inr: payload.amount_inr,
          category: canonicalCat,
          need_or_want: needOrWant,
          payment_mode: payload.payment_mode,
          merchant: payload.merchant,
          note: payload.note,
          spent_at: payload.spent_at,
        })
        .eq("id", id)
        .select(EXPENSE_LIST_COLUMNS)
        .single();

      if (error || !data) {
        showToast(error?.message || "Failed to update expense", "error");
        return;
      }

      setExpenses((prev) =>
        prev
          .map((item) => (item.id === id ? (data as Expense) : item))
          .sort(
            (a, b) =>
              new Date(b.spent_at).getTime() - new Date(a.spent_at).getTime()
          )
      );
      setEditingExpense(null);
      showToast("Expense updated", "success");
      router.refresh();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    mutationVersionRef.current += 1;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("expenses")
      .delete()
      .eq("id", id)
      .select("id");
    if (error || !data || data.length === 0) {
      showToast(error?.message || "Failed to delete expense", "error");
      return;
    }
    setExpenses((prev) => prev.filter((item) => item.id !== id));
    showToast("Expense deleted", "success");
    router.refresh();
  };

  return (
    <div className="space-y-4 pb-36">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg ${
            toast.tone === "error"
              ? "bg-rose-600"
              : "bg-zinc-900 dark:bg-[#1F7A4D]"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Personal Monthly Vault Summary Card */}
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-4 shadow-2xs dark:border-[#2E2D2B] dark:bg-[#1C1B1A]">
        <div className="flex items-start justify-between">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5132] dark:text-[#45B87E]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Private Personal Ledger
            </span>
            <div className="mt-1 font-mono text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {formatINR(monthTotal)}
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {member.has_budget_limit
                ? `spent this month of ${formatINR(member.monthly_target_inr)} target`
                : `spent this month · ${formatINR(dailyBurnRate)}/day avg burn`}
            </p>
          </div>
          <div className="text-right">
            {member.has_budget_limit ? (
              <span className="rounded-full bg-[#0F5132]/10 px-2.5 py-1 font-mono text-xs font-semibold text-[#0F5132] dark:bg-[#45B87E]/15 dark:text-[#45B87E]">
                {formatINR(remaining)} left
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F1EFEA] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:bg-[#262523] dark:text-zinc-300">
                <InfinityIcon className="h-3 w-3" />
                No Limit
              </span>
            )}
          </div>
        </div>

        {member.has_budget_limit ? (
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F1EFEA] dark:bg-[#262523]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                pct > 90
                  ? "bg-rose-600"
                  : pct > 75
                  ? "bg-[#C2410C] dark:bg-[#EA580C]"
                  : "bg-[#0F5132] dark:bg-[#45B87E]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between border-t border-[#E7E5E0] pt-2.5 font-mono text-[11px] text-zinc-500 dark:border-[#2E2D2B] dark:text-zinc-400">
            <span>Needs: {formatINR(needsTotal)}</span>
            <span>Wants: {formatINR(wantsTotal)}</span>
          </div>
        )}
      </section>

      {/* Mobile-First 7-Day Date Strip + Bottom-Sheet Calendar Trigger */}
      <DateNavigator
        activeDayKeys={activeDayKeys}
        selectedDateKey={selectedDateKey}
        onSelectDate={setSelectedDateKey}
      />

      {/* Optimistic Quick-Log Pending Cards */}
      {pendingQuickLogs.length > 0 && (
        <div className="space-y-2">
          {pendingQuickLogs.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-2xl border border-[#0F5132]/25 bg-white/80 px-4 py-3 text-xs shadow-2xs animate-pulse dark:border-[#45B87E]/30 dark:bg-[#1C1B1A]"
            >
              <div className="flex items-center gap-2.5">
                <Loader2 className="h-4 w-4 animate-spin text-[#0F5132] dark:text-[#45B87E]" />
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  Logging &ldquo;{p.text}&rdquo;...
                </span>
              </div>
              <span className="text-[10px] font-medium text-zinc-400">Categorizing</span>
            </div>
          ))}
        </div>
      )}

      {/* Exact Day-by-Day Collapsible Card Feed */}
      <DayGroupedFeed
        expenses={expenses}
        selectedDateKey={selectedDateKey}
        onClearDateFilter={() => setSelectedDateKey(null)}
        onEdit={(exp) => setEditingExpense(exp)}
        onUpdateCategory={handleUpdateCategory}
        onDelete={handleDelete}
      />

      {/* Pinned Bottom Quick-Log Bar + Dynamic Top-6 Preset Chips */}
      <QuickLogBar
        presetCategories={topSixCategories}
        onSelectPresetCategory={(cat) => setNumpadCategory(cat)}
        onOpenReceipt={() => setReceiptOpen(true)}
        onSubmitNaturalPhrase={handleQuickLogPhrase}
      />

      {/* Calculator Numpad Drawer */}
      {numpadCategory && (
        <NumpadDrawer
          category={numpadCategory}
          saving={savingNumpad}
          onClose={() => setNumpadCategory(null)}
          onSave={async (payload) => {
            setSavingNumpad(true);
            try {
              const saved = await insertExpense({
                amount_inr: payload.amount_inr,
                category: payload.category,
                payment_mode: payload.payment_mode,
                merchant: payload.merchant,
                note: payload.note,
                autoClassifyNote: payload.hasCustomNote,
              });
              if (saved) {
                setNumpadCategory(null);
              }
            } finally {
              setSavingNumpad(false);
            }
          }}
        />
      )}

      {/* Full Expense Edit Drawer */}
      {editingExpense && (
        <EditExpenseDrawer
          expense={editingExpense}
          saving={savingEdit}
          onClose={() => setEditingExpense(null)}
          onSave={handleSaveFullEdit}
        />
      )}

      {/* Receipt / UPI Screenshot Modal */}
      {receiptOpen && (
        <ReceiptUploader
          onClose={() => setReceiptOpen(false)}
          onConfirmSave={insertExpense}
        />
      )}
    </div>
  );
}
