export type RoleSlot = "dad" | "mom" | "brother" | "me";

export type ExpenseCategory =
  // Priority / Pinned (11)
  | "bills_and_utilities"
  | "commute"
  | "credit_card_bills"
  | "entertainment"
  | "fitness"
  | "food_and_drinks"
  | "groceries"
  | "insurance"
  | "medical"
  | "miscellaneous"
  | "shopping"
  // Secondary (6)
  | "emis_and_loans"
  | "education"
  | "fuel"
  | "household"
  | "rent"
  | "travel";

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
  category: ExpenseCategory | string;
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
  category_totals?: Partial<Record<ExpenseCategory, number>> | null;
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

export interface CategoryMeta {
  label: string;
  shortLabel: string;
  priority: boolean;
  defaultNeedOrWant: NeedOrWant;
  color: string;
  bgClass: string;
  textClass: string;
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  // Priority / Pinned (11)
  bills_and_utilities: {
    label: "Bills & Utilities",
    shortLabel: "Bills",
    priority: true,
    defaultNeedOrWant: "need",
    color: "#6D28D9",
    bgClass: "bg-violet-700/10 dark:bg-violet-500/18",
    textClass: "text-violet-700 dark:text-violet-300",
  },
  commute: {
    label: "Commute",
    shortLabel: "Commute",
    priority: true,
    defaultNeedOrWant: "need",
    color: "#0284C7",
    bgClass: "bg-sky-700/10 dark:bg-sky-500/18",
    textClass: "text-sky-700 dark:text-sky-300",
  },
  credit_card_bills: {
    label: "Credit Card Bills",
    shortLabel: "CC Bills",
    priority: true,
    defaultNeedOrWant: "need",
    color: "#4338CA",
    bgClass: "bg-indigo-700/10 dark:bg-indigo-500/18",
    textClass: "text-indigo-700 dark:text-indigo-300",
  },
  entertainment: {
    label: "Entertainment",
    shortLabel: "Fun",
    priority: true,
    defaultNeedOrWant: "want",
    color: "#DB2777",
    bgClass: "bg-pink-700/10 dark:bg-pink-500/18",
    textClass: "text-pink-700 dark:text-pink-300",
  },
  fitness: {
    label: "Fitness",
    shortLabel: "Fitness",
    priority: true,
    defaultNeedOrWant: "want",
    color: "#0D9488",
    bgClass: "bg-teal-700/10 dark:bg-teal-500/18",
    textClass: "text-teal-700 dark:text-teal-300",
  },
  food_and_drinks: {
    label: "Food & Drinks",
    shortLabel: "Food",
    priority: true,
    defaultNeedOrWant: "want",
    color: "#C2410C",
    bgClass: "bg-orange-700/10 dark:bg-orange-500/18",
    textClass: "text-orange-700 dark:text-orange-300",
  },
  groceries: {
    label: "Groceries",
    shortLabel: "Groceries",
    priority: true,
    defaultNeedOrWant: "need",
    color: "#0F5132",
    bgClass: "bg-[#0F5132]/10 dark:bg-[#45B87E]/18",
    textClass: "text-[#0F5132] dark:text-[#45B87E]",
  },
  insurance: {
    label: "Insurance",
    shortLabel: "Insurance",
    priority: true,
    defaultNeedOrWant: "need",
    color: "#1D4ED8",
    bgClass: "bg-blue-700/10 dark:bg-blue-500/18",
    textClass: "text-blue-700 dark:text-blue-300",
  },
  medical: {
    label: "Medical",
    shortLabel: "Medical",
    priority: true,
    defaultNeedOrWant: "need",
    color: "#DC2626",
    bgClass: "bg-rose-700/10 dark:bg-rose-500/18",
    textClass: "text-rose-700 dark:text-rose-300",
  },
  miscellaneous: {
    label: "Miscellaneous",
    shortLabel: "Misc",
    priority: true,
    defaultNeedOrWant: "want",
    color: "#52525B",
    bgClass: "bg-zinc-600/10 dark:bg-zinc-500/20",
    textClass: "text-zinc-700 dark:text-zinc-300",
  },
  shopping: {
    label: "Shopping",
    shortLabel: "Shopping",
    priority: true,
    defaultNeedOrWant: "want",
    color: "#9333EA",
    bgClass: "bg-purple-700/10 dark:bg-purple-500/18",
    textClass: "text-purple-700 dark:text-purple-300",
  },

  // Secondary (6)
  emis_and_loans: {
    label: "EMIs & Loans",
    shortLabel: "EMIs",
    priority: false,
    defaultNeedOrWant: "need",
    color: "#475569",
    bgClass: "bg-zinc-700/10 dark:bg-zinc-500/20",
    textClass: "text-zinc-700 dark:text-zinc-300",
  },
  education: {
    label: "Education",
    shortLabel: "Education",
    priority: false,
    defaultNeedOrWant: "need",
    color: "#0369A1",
    bgClass: "bg-sky-700/10 dark:bg-sky-500/18",
    textClass: "text-sky-700 dark:text-sky-300",
  },
  fuel: {
    label: "Fuel",
    shortLabel: "Fuel",
    priority: false,
    defaultNeedOrWant: "need",
    color: "#B45309",
    bgClass: "bg-amber-700/10 dark:bg-amber-500/18",
    textClass: "text-amber-700 dark:text-amber-300",
  },
  household: {
    label: "Household",
    shortLabel: "Household",
    priority: false,
    defaultNeedOrWant: "need",
    color: "#15803D",
    bgClass: "bg-green-700/10 dark:bg-green-500/18",
    textClass: "text-green-700 dark:text-green-300",
  },
  rent: {
    label: "Rent",
    shortLabel: "Rent",
    priority: false,
    defaultNeedOrWant: "need",
    color: "#0F766E",
    bgClass: "bg-teal-700/10 dark:bg-teal-500/18",
    textClass: "text-teal-700 dark:text-teal-300",
  },
  travel: {
    label: "Travel",
    shortLabel: "Travel",
    priority: false,
    defaultNeedOrWant: "want",
    color: "#EA580C",
    bgClass: "bg-orange-700/10 dark:bg-orange-500/18",
    textClass: "text-orange-700 dark:text-orange-300",
  },
};

export const PRIORITY_CATEGORIES: ExpenseCategory[] = [
  "bills_and_utilities",
  "commute",
  "credit_card_bills",
  "entertainment",
  "fitness",
  "food_and_drinks",
  "groceries",
  "insurance",
  "medical",
  "miscellaneous",
  "shopping",
];

export const SECONDARY_CATEGORIES: ExpenseCategory[] = [
  "emis_and_loans",
  "education",
  "fuel",
  "household",
  "rent",
  "travel",
];

export const ALL_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  ...PRIORITY_CATEGORIES,
  ...SECONDARY_CATEGORIES,
];

export function normalizeLegacyCategory(raw: string | null | undefined): ExpenseCategory {
  const key = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s&-]+/g, "_");

  if (key === "food") return "food_and_drinks";
  if (key === "bills") return "bills_and_utilities";
  if (key === "other" || key === "misc") return "miscellaneous";

  if ((ALL_EXPENSE_CATEGORIES as string[]).includes(key)) {
    return key as ExpenseCategory;
  }

  if (key.includes("credit")) return "credit_card_bills";
  if (key.includes("emi") || key.includes("loan")) return "emis_and_loans";
  if (key.includes("bill") || key.includes("util")) return "bills_and_utilities";
  if (key.includes("food") || key.includes("drink")) return "food_and_drinks";
  if (key.includes("grocer")) return "groceries";
  if (key.includes("commut") || key.includes("cab") || key.includes("metro")) return "commute";
  if (key.includes("travel") || key.includes("trip") || key.includes("flight")) return "travel";
  if (key.includes("fuel") || key.includes("petrol")) return "fuel";
  if (key.includes("med") || key.includes("health")) return "medical";
  if (key.includes("insur")) return "insurance";
  if (key.includes("fit") || key.includes("gym")) return "fitness";
  if (key.includes("entertain") || key.includes("movie")) return "entertainment";
  if (key.includes("shop")) return "shopping";
  if (key.includes("educ") || key.includes("book")) return "education";
  if (key.includes("house") || key.includes("home")) return "household";
  if (key.includes("rent")) return "rent";

  return "miscellaneous";
}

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
