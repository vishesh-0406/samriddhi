export type RoleSlot = "dad" | "mom" | "brother" | "me";

export type ExpenseCategory =
  | "food"
  | "travel"
  | "groceries"
  | "fuel"
  | "bills"
  | "other";

export type NeedOrWant = "need" | "want";

export type PaymentMode = "upi" | "cash" | "card" | "netbanking" | "other";

export type SavingsBucket =
  | "budget_surplus"
  | "stocks_mf"
  | "gold"
  | "fd_corpus"
  | "emergency"
  | "other";

export interface SavingsEntry {
  id: string;
  household_id: string;
  member_id: string;
  amount_inr: number;
  bucket: SavingsBucket;
  title: string;
  note: string | null;
  surplus_month: string | null;
  saved_at: string;
  created_at: string;
  updated_at: string;
}

export const SAVINGS_BUCKET_META: Record<
  SavingsBucket,
  {
    label: string;
    shortLabel: string;
    placeholder: string;
    color: string;
    bgClass: string;
    textClass: string;
  }
> = {
  budget_surplus: {
    label: "Budget Surplus",
    shortLabel: "Surplus",
    placeholder: "Monthly Unspent Surplus",
    color: "#0F5132",
    bgClass: "bg-[#0F5132]/10 dark:bg-[#45B87E]/18",
    textClass: "text-[#0F5132] dark:text-[#45B87E]",
  },
  stocks_mf: {
    label: "Stocks & Mutual Funds / SIP",
    shortLabel: "Stocks/SIP",
    placeholder: "e.g., Nifty 50 SIP, HDFC Flexi Cap",
    color: "#0369A1",
    bgClass: "bg-sky-700/10 dark:bg-sky-500/18",
    textClass: "text-sky-700 dark:text-sky-300",
  },
  gold: {
    label: "Gold / Gold Schemes",
    shortLabel: "Gold Scheme",
    placeholder: "e.g., Lalithaa Gold Scheme, SGB, Digital Gold",
    color: "#B45309",
    bgClass: "bg-amber-700/10 dark:bg-amber-500/18",
    textClass: "text-amber-700 dark:text-amber-300",
  },
  fd_corpus: {
    label: "FD / RD / VRS Corpus",
    shortLabel: "FD/Corpus",
    placeholder: "e.g., SBI FD, Post Office RD, VRS Stash",
    color: "#6D28D9",
    bgClass: "bg-violet-700/10 dark:bg-violet-500/18",
    textClass: "text-violet-700 dark:text-violet-300",
  },
  emergency: {
    label: "Emergency Fund",
    shortLabel: "Emergency",
    placeholder: "e.g., Liquid Fund, High-Yield Savings",
    color: "#C2410C",
    bgClass: "bg-orange-700/10 dark:bg-orange-500/18",
    textClass: "text-orange-700 dark:text-orange-300",
  },
  other: {
    label: "Other Goal",
    shortLabel: "Other",
    placeholder: "e.g., Laptop Fund, Travel Corpus, PPF",
    color: "#52525B",
    bgClass: "bg-zinc-600/10 dark:bg-zinc-500/20",
    textClass: "text-zinc-700 dark:text-zinc-300",
  },
};

export interface Household {
  id: string;
  name: string;
  join_code: string;
  monthly_budget_inr: number;
  created_at: string;
}

export interface SafeMemberProfile {
  id: string;
  household_id: string;
  role_slot: RoleSlot;
  display_name: string;
  monthly_target_inr: number;
  has_budget_limit: boolean;
  avatar_color: string;
  has_pin: boolean;
}

export interface CurrentMember extends SafeMemberProfile {
  email: string;
}

export interface Expense {
  id: string;
  household_id: string;
  member_id: string;
  amount_inr: number;
  category: ExpenseCategory;
  need_or_want: NeedOrWant;
  payment_mode: PaymentMode;
  merchant: string | null;
  note: string | null;
  raw_input: string | null;
  receipt_path: string | null;
  spent_at: string;
  created_at: string;
  updated_at: string;
}

export interface TempViewGrant {
  id: string;
  household_id: string;
  viewer_id: string;
  target_member_id: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface HouseholdOverviewRow {
  member_id: string | null;
  role_slot: RoleSlot | "other_members";
  display_name: string;
  avatar_color: string;
  monthly_target_inr: number;
  has_budget_limit: boolean;
  is_anonymized_aggregate?: boolean;
  total_spent_inr: number;
  needs_total_inr: number;
  wants_total_inr: number;
  food_total_inr: number;
  travel_total_inr: number;
  groceries_total_inr: number;
  fuel_total_inr: number;
  bills_total_inr: number;
  other_total_inr: number;
  logging_days_count: number;
  expense_count: number;
}

export interface AiAuditMessage {
  id: string;
  member_id: string;
  role: "user" | "assistant";
  content: string;
  audit_flags?: {
    impulse_leaks?: Array<{ label: string; amount_inr: number; reason: string }>;
    weekly_cutback_target_inr?: number;
    top_leak_category?: ExpenseCategory;
  } | null;
  created_at: string;
}

export const CATEGORY_META: Record<
  ExpenseCategory,
  {
    label: string;
    shortLabel: string;
    defaultNeedOrWant: NeedOrWant;
    color: string;
    bgClass: string;
    textClass: string;
  }
> = {
  food: {
    label: "Food",
    shortLabel: "Food",
    defaultNeedOrWant: "want",
    color: "#C2410C",
    bgClass: "bg-orange-700/10 dark:bg-orange-500/18",
    textClass: "text-orange-700 dark:text-orange-300",
  },
  travel: {
    label: "Travel/Cab",
    shortLabel: "Travel",
    defaultNeedOrWant: "need",
    color: "#0369A1",
    bgClass: "bg-sky-700/10 dark:bg-sky-500/18",
    textClass: "text-sky-700 dark:text-sky-300",
  },
  groceries: {
    label: "Groceries",
    shortLabel: "Groceries",
    defaultNeedOrWant: "need",
    color: "#0F5132",
    bgClass: "bg-[#0F5132]/10 dark:bg-[#45B87E]/18",
    textClass: "text-[#0F5132] dark:text-[#45B87E]",
  },
  fuel: {
    label: "Fuel",
    shortLabel: "Fuel",
    defaultNeedOrWant: "need",
    color: "#B45309",
    bgClass: "bg-amber-700/10 dark:bg-amber-500/18",
    textClass: "text-amber-700 dark:text-amber-300",
  },
  bills: {
    label: "Bills",
    shortLabel: "Bills",
    defaultNeedOrWant: "need",
    color: "#6D28D9",
    bgClass: "bg-violet-700/10 dark:bg-violet-500/18",
    textClass: "text-violet-700 dark:text-violet-300",
  },
  other: {
    label: "Other",
    shortLabel: "Other",
    defaultNeedOrWant: "want",
    color: "#52525B",
    bgClass: "bg-zinc-600/10 dark:bg-zinc-500/20",
    textClass: "text-zinc-700 dark:text-zinc-300",
  },
};

export const ROLE_SLOT_META: Record<
  RoleSlot,
  { label: string; relationHint: string; defaultColor: string; defaultTargetInr: number }
> = {
  dad: {
    label: "Venkatesh",
    relationHint: "Dad",
    defaultColor: "#0369A1",
    defaultTargetInr: 20000,
  },
  mom: {
    label: "Madhavi",
    relationHint: "Mom",
    defaultColor: "#BE185D",
    defaultTargetInr: 18000,
  },
  brother: {
    label: "Vignesh",
    relationHint: "Brother",
    defaultColor: "#C2410C",
    defaultTargetInr: 12000,
  },
  me: {
    label: "Vishesh",
    relationHint: "Admin / Me",
    defaultColor: "#0F5132",
    defaultTargetInr: 15000,
  },
};
