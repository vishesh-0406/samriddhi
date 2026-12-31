import { generateWithFallback, getGeminiClient } from "@/lib/ai/gemini";
import {
  ALL_EXPENSE_CATEGORIES,
  CATEGORY_META,
  type ExpenseCategory,
  type NeedOrWant,
  type PaymentMode,
  normalizeLegacyCategory,
} from "@/types/samriddhi";

export interface ParsedExpenseResult {
  amount_inr: number;
  category: ExpenseCategory;
  need_or_want: NeedOrWant;
  payment_mode: PaymentMode;
  merchant: string | null;
  note: string;
  spent_at?: string | null;
  source: "gemini" | "fallback";
}

export interface ISTContext {
  todayKey: string;
  yesterdayKey: string;
  nowTimeHMS: string;
  nowIso: string;
  readableNow: string;
}

export interface ExtractedTimeInfo {
  spentAt: string | null;
  strippedText: string;
  sawTimePattern: boolean;
  extractedHours: number[];
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function getCurrentISTContext(now: Date = new Date()): ISTContext {
  const partsFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const getParts = (d: Date) => {
    const parts = partsFormatter.formatToParts(d);
    const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
    const hr = get("hour") === "24" ? "00" : get("hour");
    return {
      dayKey: `${get("year")}-${get("month")}-${get("day")}`,
      hms: `${hr}:${get("minute")}:${get("second")}`,
    };
  };

  const today = getParts(now);
  const yesterday = getParts(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  return {
    todayKey: today.dayKey,
    yesterdayKey: yesterday.dayKey,
    nowTimeHMS: today.hms,
    nowIso: `${today.dayKey}T${today.hms}+05:30`,
    readableNow: `${today.dayKey} ${today.hms.slice(0, 5)} IST (+05:30)`,
  };
}

function resolve24Hour(
  rawHour: number,
  meridiemRaw?: string,
  periodRaw?: string
): number | null {
  if (!Number.isInteger(rawHour) || rawHour < 0 || rawHour > 23) return null;

  const mer = (meridiemRaw || "").replace(/[^a-z]/gi, "").toLowerCase();
  const per = (periodRaw || "").trim().toLowerCase();

  if (mer === "am") {
    if (rawHour < 1 || rawHour > 12) return null;
    return rawHour === 12 ? 0 : rawHour;
  }
  if (mer === "pm") {
    if (rawHour < 1 || rawHour > 12) return null;
    return rawHour === 12 ? 12 : rawHour + 12;
  }

  if (per === "evening" || per === "night") {
    if (rawHour >= 1 && rawHour <= 11) return rawHour + 12;
    if (rawHour === 12 && per === "night") return 0;
    return rawHour;
  }
  if (per === "afternoon") {
    if (rawHour >= 1 && rawHour <= 6) return rawHour + 12;
    return rawHour;
  }
  if (per === "noon") {
    return rawHour === 12 ? 12 : rawHour < 12 ? rawHour + 12 : rawHour;
  }
  if (per === "morning") {
    if (rawHour === 12) return 0;
    return rawHour;
  }

  return rawHour;
}

/**
 * Deterministically extracts IST (+05:30) timestamp from natural-language phrases
 * and strips matched time expressions from the string so time digits never corrupt amount_inr.
 */
export function extractSpentAtIST(
  input: string,
  now: Date = new Date()
): ExtractedTimeInfo {
  const ctx = getCurrentISTContext(now);
  let working = ` ${input} `;
  let dayWord: "today" | "yesterday" | null = null;
  let hour24: number | null = null;
  let minute = 0;
  let sawTimePattern = false;
  const extractedHours: number[] = [];

  // 1. Explicit HH:MM with optional day, pre/post period (morning/evening/night), or am/pm
  const colonTimeRegex =
    /(?:^|\b)(?:(today|yesterday)\s+)?(?:(?:(?:at|around|by|approx\.?)\s+|(?:in\s+the\s+)?(morning|afternoon|evening|night)\s+){0,2})(\d{1,2}):([0-5]\d)(?:\s*(a\.?\s*m\.?|p\.?\s*m\.?))?(?:\s*(?:in\s+the\s+)?(morning|afternoon|evening|night|noon))?(?!\w)/gi;

  working = working.replace(
    colonTimeRegex,
    (
      match,
      dayMatch: string | undefined,
      prePeriod: string | undefined,
      hStr: string,
      mStr: string,
      meridiem: string | undefined,
      postPeriod: string | undefined
    ) => {
      const rawH = Number(hStr);
      const rawM = Number(mStr);
      const resolved = resolve24Hour(rawH, meridiem, postPeriod || prePeriod);
      if (resolved === null || rawM < 0 || rawM > 59) return match;

      sawTimePattern = true;
      extractedHours.push(rawH);
      if (dayMatch?.toLowerCase() === "yesterday") dayWord = "yesterday";
      else if (dayMatch?.toLowerCase() === "today" && !dayWord) dayWord = "today";

      if (hour24 === null) {
        hour24 = resolved;
        minute = rawM;
      }
      return " ";
    }
  );

  // 2. Hour with explicit am/pm (e.g., "yesterday 8 pm", "at 9 am", "around 10 p.m.")
  const meridiemTimeRegex =
    /(?:^|\b)(?:(today|yesterday)\s+)?(?:(?:(?:at|around|by|approx\.?)\s+|(?:in\s+the\s+)?(morning|afternoon|evening|night)\s+){0,2})(\d{1,2})\s*(a\.?\s*m\.?|p\.?\s*m\.?)(?:\s*(?:in\s+the\s+)?(morning|afternoon|evening|night|noon))?(?!\w)/gi;

  working = working.replace(
    meridiemTimeRegex,
    (
      match,
      dayMatch: string | undefined,
      prePeriod: string | undefined,
      hStr: string,
      meridiem: string,
      postPeriod: string | undefined
    ) => {
      const rawH = Number(hStr);
      const resolved = resolve24Hour(rawH, meridiem, postPeriod || prePeriod);
      if (resolved === null) return match;

      sawTimePattern = true;
      extractedHours.push(rawH);
      if (dayMatch?.toLowerCase() === "yesterday") dayWord = "yesterday";
      else if (dayMatch?.toLowerCase() === "today" && !dayWord) dayWord = "today";

      if (hour24 === null) {
        hour24 = resolved;
        minute = 0;
      }
      return " ";
    }
  );

  // 3a. Period before hour without colon/am/pm (e.g., "evening 6", "at night 9")
  const prePeriodHourRegex =
    /(?:^|\b)(?:(today|yesterday)\s+)?(?:(?:at|around|by|approx\.?)\s+)?(?:in\s+the\s+)?(morning|afternoon|evening|night)\s+(?:(?:at|around|by)\s+)?(\d{1,2})(?!\s*(?:rupees?|rs\.?|inr|₹|\d|\.|,|%|kg|g|ml|l|packets?|pcs|pieces?|plates?|cups?|bottles?))\b/gi;

  working = working.replace(
    prePeriodHourRegex,
    (match, dayMatch: string | undefined, period: string, hStr: string) => {
      const rawH = Number(hStr);
      if (rawH < 1 || rawH > 12) return match;
      const resolved = resolve24Hour(rawH, undefined, period);
      if (resolved === null) return match;

      sawTimePattern = true;
      extractedHours.push(rawH);
      if (dayMatch?.toLowerCase() === "yesterday") dayWord = "yesterday";
      else if (dayMatch?.toLowerCase() === "today" && !dayWord) dayWord = "today";

      if (hour24 === null) {
        hour24 = resolved;
        minute = 0;
      }
      return " ";
    }
  );

  // 3b. Hour before period without colon/am/pm (e.g., "6 evening", "9 in the morning")
  const postPeriodHourRegex =
    /(?:^|\b)(?:(today|yesterday)\s+)?(?:(?:at|around|by|approx\.?)\s+)?(\d{1,2})\s+(?:o'?clock\s+)?(?:in\s+the\s+)?(morning|afternoon|evening|night)\b/gi;

  working = working.replace(
    postPeriodHourRegex,
    (match, dayMatch: string | undefined, hStr: string, period: string) => {
      const rawH = Number(hStr);
      if (rawH < 1 || rawH > 12) return match;
      const resolved = resolve24Hour(rawH, undefined, period);
      if (resolved === null) return match;

      sawTimePattern = true;
      extractedHours.push(rawH);
      if (dayMatch?.toLowerCase() === "yesterday") dayWord = "yesterday";
      else if (dayMatch?.toLowerCase() === "today" && !dayWord) dayWord = "today";

      if (hour24 === null) {
        hour24 = resolved;
        minute = 0;
      }
      return " ";
    }
  );

  // 4. Standalone "yesterday" / "today"
  if (!dayWord) {
    if (/\byesterday\b/i.test(working)) dayWord = "yesterday";
    else if (/\btoday\b/i.test(working)) dayWord = "today";
  }

  working = working
    .replace(/\b(today|yesterday|around|approx\.?)\b/gi, " ")
    .replace(/\bat\s*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();

  let spentAt: string | null = null;
  const targetDayKey = dayWord === "yesterday" ? ctx.yesterdayKey : ctx.todayKey;

  if (hour24 !== null) {
    spentAt = `${targetDayKey}T${pad2(hour24)}:${pad2(minute)}:00+05:30`;
  } else if (dayWord === "yesterday") {
    spentAt = `${ctx.yesterdayKey}T${ctx.nowTimeHMS}+05:30`;
  }

  return {
    spentAt,
    strippedText: working,
    sawTimePattern,
    extractedHours,
  };
}

const EDUCATION_KEYWORDS =
  /\b(book|books|textbook|notebook|notebooks|stationery|pen|pencil|tuition|school|college|fees|exam|course|udemy|coursera|coaching|study)\b/i;

const SNACK_DRINK_WANT_KEYWORDS =
  /\b(kurkure|kukure|kurkurey|lays|chips|biscuit|biscuits|biskit|namkeen|chocolate|chocolates|chocolat|ice cream|icecream|chai|tea|coffee|snack|snacks|samosa|momos|panipuri|pani puri|chaat|maggi|maggie|noodles|cold drink|coke|pepsi|juice|shake|swiggy|zomato|pizza|burger|biryani|biriyani|kfc|mcdonald|dominos|cafe|starbucks|third wave|cake|dessert|sweets|mithai|restaurant|bar|pub|beer|alcohol)\b/i;

const STREAMING_ENTERTAINMENT_KEYWORDS =
  /\b(jiosaavn|saavn|spotify|netflix|prime video|amazon prime|hotstar|jiocinema|sonyliv|zee5|youtube|yt premium|movie|cinema|pvr|inox|bookmyshow|concert|ps5|xbox|gaming|arcade)\b/i;

const NEED_KEYWORDS =
  /\b(book|books|textbook|notebook|notebooks|stationery|tuition|fees|exam|course|udemy|coursera|medical|medcin|medicin|medicine|pharmacy|apollo|medplus|1mg|pharmeasy|doctor|clinic|hospital|tablet|health|lab|diagnostic|milk|sabzi|veg|vegetable|fruit|grocer|kirana|ration|blinkit|zepto|instamart|dmart|bigbasket|rent|lease|pg|hostel|electricity|bescom|water|gas|indane|bharatgas|hp gas|wifi|broadband|act|airtel|jio|recharge|maintenance|society|maid|cook|plumber|electrician|emi|loan|mortgage|credit card bill|card bill|hdfc card|sbi card|icici card|axis card|insurance|lic|policy|premium|term plan|metro|bus|train|local|auto|rickshaw|cab|uber|ola|rapido|commute|fuel|petrol|petrl|diesel|diesl|cng|hpcl|bpcl|indian oil|shell|tiffin|mess|home food|dabba)\b/i;

const WANT_KEYWORDS =
  /\b(kurkure|kukure|kurkurey|lays|chips|biscuit|biscuits|biskit|namkeen|maggi|maggie|swiggy|zomato|pizza|burger|biryani|biriyani|kfc|mcdonald|dominos|cafe|coffee|starbucks|third wave|chai|tea|snack|snacks|samosa|momos|panipuri|pani puri|chaat|ice cream|icecream|cake|chocolate|chocolates|chocolat|dessert|sweets|mithai|restaurant|bar|pub|beer|alcohol|jiosaavn|saavn|spotify|netflix|prime video|hotstar|jiocinema|sonyliv|zee5|youtube|yt premium|movie|cinema|pvr|inox|bookmyshow|gaming|ps5|xbox|steam|gym|cult|cultfit|cult\.fit|cult fit|fitness|yoga|protein|whey|gadget|earbuds|headphone|smartwatch|iphone|gift|party|treat|shopping|clothes|shoes|myntra|ajio|nykaa|flipkart|amazon|zara|h&m|flight|indigo|air india|vistara|resort|vacation|trip|hotel|makemytrip|goibibo|salon|spa|timepass)\b/i;

export function heuristicNeedOrWant(
  category: ExpenseCategory | string,
  note: string | null
): NeedOrWant {
  const canonical = normalizeLegacyCategory(category);
  const text = (note || "").trim();

  // Strict rule: miscellaneous is strictly for casual/timepass/impulse expenses ("want")
  if (canonical === "miscellaneous") {
    return "want";
  }

  if (text && WANT_KEYWORDS.test(text)) return "want";
  if (text && NEED_KEYWORDS.test(text)) return "need";
  return CATEGORY_META[canonical]?.defaultNeedOrWant || "need";
}

export async function classifyNeedOrWant(
  category: ExpenseCategory | string,
  note: string | null,
  amountInr: number
): Promise<NeedOrWant> {
  const canonical = normalizeLegacyCategory(category);
  const text = (note || "").trim();

  // Enforce miscellaneous strictly as "want"
  if (canonical === "miscellaneous") {
    return "want";
  }

  if (!text) return CATEGORY_META[canonical]?.defaultNeedOrWant || "need";

  if (WANT_KEYWORDS.test(text)) return "want";
  if (NEED_KEYWORDS.test(text)) return "need";

  const ai = getGeminiClient();
  if (!ai) {
    return heuristicNeedOrWant(canonical, text);
  }

  try {
    const prompt = `You are a strict, objective Indian personal finance auditor.
Classify this expense as strictly "need" or "want" (people rationalize wants as needs, so stay objective).
Strict rules:
- "miscellaneous" is ALWAYS strictly for casual/timepass/impulse expenses ("want").
- Educational items (book, books, notebook, stationery, tuition, course, exam) are ALWAYS "need".
- Snacks/chips/beverages (kurkure, lays, biscuit, chocolate, ice cream, chai, snack, maggi) and streaming apps (JioSaavn, Spotify, Netflix, Hotstar, YouTube) are ALWAYS "want".
- "need": raw groceries & cooking staples, home meals/tiffin/mess, bills/utilities, rent, credit card bill / EMI repayment, insurance, medical, daily work/college commute, fuel, education/books, household maintenance/help.
- "want": restaurants, Swiggy/Zomato, snacks/chips/coffee, entertainment/movies/OTT/music streaming, gym/fitness memberships, shopping/clothes/gadgets, outstation flights/hotels/trips, gifts/parties, miscellaneous.

Category: ${canonical}
Description: "${text}"
Amount: ₹${amountInr}

Return strict JSON only: {"need_or_want": "need" | "want"}`;

    const response = await generateWithFallback(ai, {
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    const parsed = JSON.parse(response.text?.trim() || "{}") as {
      need_or_want?: string;
    };
    const val = String(parsed.need_or_want || "").trim().toLowerCase();
    if (val === "need" || val === "want") return val;
  } catch {
    // fall back to deterministic heuristic
  }

  return heuristicNeedOrWant(canonical, text);
}

const VALID_MODES: PaymentMode[] = ["upi", "cash", "card", "netbanking", "other"];
const QUANTITY_UNIT_REGEX =
  /\b(packets?|pcs|pieces?|plates?|cups?|bottles?|kg|liters?|litres?|boxes?|cans?|bars?|nos?|qty)\b|\b\d+\s*[x*]\s*\d+/i;

function extractCurrencyAmount(text: string): { amount: number; matchedToken: string } | null {
  // Prefer explicit currency-prefixed or currency-suffixed numbers first
  const explicitMatch =
    text.match(/(?:₹|rs\.?|inr)\s*(\d+(?:,\d+)*(?:\.\d{1,2})?)/i) ||
    text.match(/(\d+(?:,\d+)*(?:\.\d{1,2})?)\s*(?:rupees?|rs\.?|inr)\b/i) ||
    text.match(/(\d+(?:,\d+)*(?:\.\d{1,2})?)/);
  if (!explicitMatch) return null;
  const amount = Number(explicitMatch[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return { amount, matchedToken: explicitMatch[0] };
}

/**
 * Deterministic fallback parser mapping casual/typo-ridden Indian phrases to the 17-category taxonomy.
 * Used only when GEMINI_API_KEY is unset or when Gemini throws/times out.
 */
export function fallbackParseExpense(
  input: string,
  now: Date = new Date()
): ParsedExpenseResult | null {
  const cleaned = input.trim();
  const istCtx = getCurrentISTContext(now);
  const timeInfo = extractSpentAtIST(cleaned, now);
  const amountSource = timeInfo.strippedText || cleaned;
  const extracted = extractCurrencyAmount(amountSource);
  if (!extracted) return null;

  const amount = extracted.amount;
  const lower = amountSource.toLowerCase();

  let category: ExpenseCategory = "miscellaneous";

  if (/\b(credit card|cc bill|card bill|sbi card|hdfc card|icici card|axis card|amex)\b/.test(lower)) {
    category = "credit_card_bills";
  } else if (/\b(emi|loan|bajaj|instalment|installment|mortgage)\b/.test(lower)) {
    category = "emis_and_loans";
  } else if (/\b(rent|pg|hostel|lease|deposit)\b/.test(lower)) {
    category = "rent";
  } else if (/\b(insurance|lic|policy|term plan|health cover|car insurance|bike insurance)\b/.test(lower)) {
    category = "insurance";
  } else if (/\b(medical|medcin|medicin|medicine|pharmacy|apollo|medplus|1mg|pharmeasy|doctor|clinic|hospital|tablet|lab|dental|health)\b/.test(lower)) {
    category = "medical";
  } else if (/\b(cult|cultfit|cult\.fit|gym|fitness|yoga|pilates|protein|whey|trainer|swimming)\b/.test(lower)) {
    category = "fitness";
  } else if (STREAMING_ENTERTAINMENT_KEYWORDS.test(lower)) {
    category = "entertainment";
  } else if (EDUCATION_KEYWORDS.test(lower)) {
    category = "education";
  } else if (/\b(maintenance|apt|apartment|society|maid|cook|plumber|electrician|detergent|cleaning|furniture|appliance|repair|hardware|household)\b/.test(lower)) {
    category = "household";
  } else if (/\b(fuel|petrol|petrl|diesel|diesl|cng|hpcl|bpcl|indian oil|shell)\b/.test(lower)) {
    category = "fuel";
  } else if (/\b(flight|indigo|air india|vistara|makemytrip|goibibo|hotel|resort|vacation|trip|holiday|irctc|outstation)\b/.test(lower)) {
    category = "travel";
  } else if (/\b(uber|ola|rapido|auto|cab|rickshaw|metro|bus|local|commute|toll|parking)\b/.test(lower)) {
    category = "commute";
  } else if (SNACK_DRINK_WANT_KEYWORDS.test(lower) || /\b(lunch|dinner|breakfast|food|meal|tiffin|mess)\b/.test(lower)) {
    // Check snacks/chips/beverages BEFORE groceries so kurkure/kukure/lays/biscuit/maggi map to food_and_drinks
    category = "food_and_drinks";
  } else if (/\b(milk|sabzi|veg|vegetable|fruit|grocery|groceries|blinkit|zepto|instamart|dmart|bigbasket|kirana|ration|curd|paneer|meat|chicken|mutton|fish|bread|eggs|atta|rice|dal)\b/.test(lower)) {
    category = "groceries";
  } else if (/\b(electricity|bescom|water|gas|wifi|broadband|act|jio|airtel|recharge|bill|dth|postpaid|utility|utilities)\b/.test(lower)) {
    category = "bills_and_utilities";
  } else if (/\b(amazon|flipkart|myntra|ajio|nykaa|zara|mall|clothes|shoes|shirt|jeans|shopping|watch|earbuds|gadget|gift)\b/.test(lower)) {
    category = "shopping";
  }

  let payment_mode: PaymentMode = "upi";
  if (/\bcash\b/.test(lower)) payment_mode = "cash";
  else if (/\b(card|credit|debit|visa|mastercard|rupay)\b/.test(lower)) payment_mode = "card";
  else if (/\b(netbanking|neft|imps|rtgs)\b/.test(lower)) payment_mode = "netbanking";
  else if (/\b(upi|gpay|phonepe|paytm|bhim)\b/.test(lower)) payment_mode = "upi";

  const note = amountSource
    .replace(extracted.matchedToken, "")
    .replace(/\b(upi|cash|card|gpay|phonepe|paytm|via|by|for|rs\.?|inr|rupees?|at|around|today|yesterday)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const need_or_want = heuristicNeedOrWant(category, note || amountSource);

  return {
    amount_inr: amount,
    category,
    need_or_want,
    payment_mode,
    merchant: note ? note.slice(0, 50) : null,
    note: note || CATEGORY_META[category].label,
    spent_at: timeInfo.spentAt || istCtx.nowIso,
    source: "fallback",
  };
}

function normalizeSpentAtIST(rawSpentAt: unknown): string | null {
  if (!rawSpentAt) return null;
  const s = String(rawSpentAt).trim();
  if (!s) return null;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return getCurrentISTContext(d).nowIso;
}

function normalizeAiParsedExpense(
  parsed: Record<string, unknown>,
  defaultNote: string,
  options?: {
    rawInput?: string;
    istCtx?: ISTContext;
    timeInfo?: ExtractedTimeInfo;
    defaultToNow?: boolean;
  }
): ParsedExpenseResult | null {
  let amount = Number(parsed?.amount_inr);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  // Guard against LLM multiplying a time-of-day digit by the price (e.g., 80 * 6 from "6:12" = 480)
  if (options?.timeInfo?.sawTimePattern && options.rawInput) {
    const hasQuantityUnit = QUANTITY_UNIT_REGEX.test(options.rawInput);
    const isolated = extractCurrencyAmount(options.timeInfo.strippedText || "");
    if (!hasQuantityUnit && isolated && amount !== isolated.amount) {
      const ratio = amount / isolated.amount;
      const looksLikeTimeMultiplication =
        options.timeInfo.extractedHours.some((h) => h > 1 && Math.abs(ratio - h) < 0.01) ||
        amount > isolated.amount;
      if (looksLikeTimeMultiplication) {
        amount = isolated.amount;
      }
    }
  }

  let category = normalizeLegacyCategory(String(parsed.category || ""));

  const rawMode = String(parsed.payment_mode || "")
    .trim()
    .toLowerCase();
  const payment_mode: PaymentMode = VALID_MODES.includes(rawMode as PaymentMode)
    ? (rawMode as PaymentMode)
    : "upi";

  const noteStr = parsed.note ? String(parsed.note).trim().slice(0, 80) : defaultNote;
  const merchantStr = parsed.merchant ? String(parsed.merchant).trim().slice(0, 60) : null;
  const combinedText = `${noteStr} ${merchantStr || ""} ${defaultNote}`;

  // Guardrails: enforce deterministic consistency even if LLM slips
  if (EDUCATION_KEYWORDS.test(combinedText)) {
    category = "education";
  } else if (STREAMING_ENTERTAINMENT_KEYWORDS.test(combinedText)) {
    category = "entertainment";
  } else if (
    SNACK_DRINK_WANT_KEYWORDS.test(combinedText) &&
    (category === "groceries" || category === "miscellaneous")
  ) {
    category = "food_and_drinks";
  }

  const rawNeedWant = String(parsed.need_or_want || "")
    .trim()
    .toLowerCase();
  const need_or_want: NeedOrWant =
    category === "miscellaneous"
      ? "want"
      : category === "education"
      ? "need"
      : STREAMING_ENTERTAINMENT_KEYWORDS.test(combinedText) ||
        SNACK_DRINK_WANT_KEYWORDS.test(combinedText)
      ? "want"
      : rawNeedWant === "want" || rawNeedWant === "need"
      ? rawNeedWant
      : heuristicNeedOrWant(category, combinedText);

  let spentAt: string | null = options?.timeInfo?.spentAt || null;
  if (!spentAt) {
    spentAt = normalizeSpentAtIST(parsed.spent_at);
  }
  if (!spentAt && options?.defaultToNow && options.istCtx) {
    spentAt = options.istCtx.nowIso;
  }

  return {
    amount_inr: amount,
    category,
    need_or_want,
    payment_mode,
    merchant: merchantStr,
    note: noteStr || CATEGORY_META[category].label,
    spent_at: spentAt,
    source: "gemini",
  };
}

const TAXONOMY_PROMPT_LIST = ALL_EXPENSE_CATEGORIES.map(
  (k) => `"${k}" (${CATEGORY_META[k].label})`
).join(", ");

const PARSER_SYSTEM_STEPS = `Follow these 3 steps strictly:
Step 1 — Spell-correct & decode intent first:
Assume the user types hastily on a phone with typos, phonetic spellings, or Indian slang/brands (e.g., "kukure" / "kurkure" -> Kurkure chips; "biriyani" -> Biryani; "medcin" -> Medicine; "petrl" -> Petrol; "jiosaavn" / "spotify" / "netflix" -> Entertainment subscription; "cultfit" -> Fitness; "rapido" / "auto" -> Commute).

Step 2 — Map to the exact 17 canonical category keys consistently (identical items must NEVER split across two categories):
Keys: ${TAXONOMY_PROMPT_LIST}
- Snacks, chips, biscuits, chocolates, sweets, street food, chai/coffee, restaurant meals, Swiggy/Zomato -> ALWAYS "food_and_drinks" ("want" for snacks/delivery/eating out; "need" only for basic daily tiffin/mess meals).
- Music/video streaming subscriptions (JioSaavn, Spotify, Netflix, Prime Video, Hotstar, YouTube Premium) -> ALWAYS "entertainment" ("want").
- Raw cooking staples & household supermarket runs (milk, vegetables, fruits, rice, dal, atta, oil, DMart/Blinkit/Zepto staples) -> ALWAYS "groceries" ("need").
- Books, stationery, courses, tuition, exam fees -> ALWAYS "education" ("need").
- Use "miscellaneous" ("want") ONLY as a true last resort when the item genuinely fits none of the other 16 categories. "miscellaneous" is strictly for casual/timepass/impulse expenses and MUST always be "want".

Step 3 — Clean up the display "note":
Fix obvious typos in the returned "note" (e.g., "kukure" -> "Kurkure", "biriyani" -> "Biryani", "medcin" -> "Medicine", "petrl" -> "Petrol") while keeping it concise (1-4 words).`;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Gemini parse timeout")), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export async function parseNaturalExpense(
  input: string,
  now: Date = new Date()
): Promise<ParsedExpenseResult | null> {
  const istCtx = getCurrentISTContext(now);
  const timeInfo = extractSpentAtIST(input, now);

  const ai = getGeminiClient();
  if (!ai) {
    return fallbackParseExpense(input, now);
  }

  try {
    const prompt = `Extract an Indian household expense from this user message: "${input}".
Current IST Date & Time (Asia/Kolkata, +05:30): ${istCtx.readableNow} (ISO: ${istCtx.nowIso})
Today IST date: ${istCtx.todayKey} | Yesterday IST date: ${istCtx.yesterdayKey}
Text with time phrase removed: "${timeInfo.strippedText || input}"

${PARSER_SYSTEM_STEPS}

CRITICAL AMOUNT & TIME RULES:
1. NEVER multiply a time-of-day number (like 6 in "6:12", 9 in "9:00 a.m.", 11 in "11:30 morning", or 8 in "8 pm") by the price!
   Example: "80 rupees for Maggie at evening 6:12" -> amount_inr MUST be 80 (NEVER 480).
   Example: "100 rupees for meat today at around 9:00 a.m." -> amount_inr MUST be 100.
   Only multiply if an explicit quantity unit is present (e.g., "2 packets of 20").
2. Extract any explicit or relative time ("today at 9:00 a.m.", "around 9:26 am", "evening 6:12", "11:30 morning", "yesterday 8 pm") and return spent_at as an ISO-8601 timestamp with +05:30 offset (e.g., "${istCtx.todayKey}T18:12:00+05:30"). If no time is mentioned, return spent_at: null.
3. Do NOT include time phrases ("at evening 6:12", "today around 9 am") inside the returned "note".

Return strict JSON only:
- amount_inr (number > 0)
- category (exact key from the 17 keys above)
- need_or_want ("need" or "want")
- payment_mode ("upi" | "cash" | "card" | "netbanking" | "other", default "upi")
- merchant (short clean string or null)
- spent_at (ISO 8601 string with +05:30 offset or null)
- note (clean, spell-corrected 1-4 word description without time phrases)`;

    const response = await withTimeout(
      generateWithFallback(ai, {
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        },
      }),
      8000
    );

    const raw = response.text?.trim() || "";
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (
      normalizeAiParsedExpense(parsed, timeInfo.strippedText.slice(0, 80) || input.slice(0, 80), {
        rawInput: input,
        istCtx,
        timeInfo,
        defaultToNow: true,
      }) || fallbackParseExpense(input, now)
    );
  } catch {
    return fallbackParseExpense(input, now);
  }
}

export async function parseReceiptImage(
  base64Data: string,
  mimeType: string
): Promise<ParsedExpenseResult | null> {
  const ai = getGeminiClient();
  if (!ai) {
    return null;
  }

  try {
    const prompt = `You are parsing an Indian retail receipt, restaurant bill, or UPI payment screenshot (GPay / PhonePe / Paytm / BHIM).

${PARSER_SYSTEM_STEPS}

Return strict JSON only:
- amount_inr (number > 0, total paid amount)
- merchant (clean string or null, e.g., "Swiggy", "Indian Oil", "DMart", "Apollo Pharmacy", or recipient name)
- category (exact key from the 17 keys above)
- need_or_want ("need" or "want" based on item/merchant context)
- payment_mode ("upi" | "cash" | "card" | "netbanking" | "other")
- spent_at (ISO 8601 timestamp string in Asia/Kolkata if date/time visible, otherwise null)
- note (clean, spell-corrected 1-4 word summary)`;

    const response = await withTimeout(
      generateWithFallback(ai, {
        contents: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          { text: prompt },
        ],
        config: {
          responseMimeType: "application/json",
        },
      }),
      12000
    );

    const raw = response.text?.trim() || "";
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return normalizeAiParsedExpense(parsed, "Receipt Expense");
  } catch {
    return null;
  }
}
