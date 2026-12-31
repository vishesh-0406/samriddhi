import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const srcRoot = path.resolve(import.meta.dirname, "../src");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(srcRoot, specifier.slice(2));
      for (const candidate of [target, `${target}.ts`, `${target}.tsx`]) {
        try {
          return nextResolve(pathToFileURL(candidate).href, context);
        } catch {
          // try next extension
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { fallbackParseExpense, parseNaturalExpense, getCurrentISTContext } =
  await import("../src/lib/ai/expense-parser.ts");

// Fixed reference clock: 2026-12-31 20:46:22 IST (+05:30)
const fixedNow = new Date("2026-12-31T20:46:22+05:30");
const ctx = getCurrentISTContext(fixedNow);

const cases = [
  {
    input: "80 rupees for Maggie at evening 6:12",
    expectedAmount: 80,
    expectedSpentAt: `${ctx.todayKey}T18:12:00+05:30`,
  },
  {
    input: "100 rupees for meat today at around 9:00 a.m.",
    expectedAmount: 100,
    expectedSpentAt: `${ctx.todayKey}T09:00:00+05:30`,
  },
  {
    input: "20 rupees for BND",
    expectedAmount: 20,
    expectedSpentAt: ctx.nowIso,
  },
  {
    input: "50 rupees for paneer at 11:30 morning",
    expectedAmount: 50,
    expectedSpentAt: `${ctx.todayKey}T11:30:00+05:30`,
  },
];

// Ensure deterministic parser path works without Gemini key
const prevKey = process.env.GEMINI_API_KEY;
delete process.env.GEMINI_API_KEY;

console.log("=== Running Samriddhi Quick-Log IST & Amount Verification ===");
for (const tc of cases) {
  const fallbackRes = fallbackParseExpense(tc.input, fixedNow);
  assert.ok(fallbackRes, `Expected fallback result for "${tc.input}"`);
  assert.equal(
    fallbackRes.amount_inr,
    tc.expectedAmount,
    `Amount mismatch for "${tc.input}": got ${fallbackRes.amount_inr}`
  );
  assert.equal(
    fallbackRes.spent_at,
    tc.expectedSpentAt,
    `spent_at mismatch for "${tc.input}": got ${fallbackRes.spent_at}`
  );

  const parsedRes = await parseNaturalExpense(tc.input, fixedNow);
  assert.ok(parsedRes, `Expected parseNaturalExpense result for "${tc.input}"`);
  assert.equal(parsedRes.amount_inr, tc.expectedAmount);
  assert.equal(parsedRes.spent_at, tc.expectedSpentAt);

  console.log(
    `PASS | "${tc.input}" -> amount_inr=${parsedRes.amount_inr}, spent_at=${parsedRes.spent_at}, category=${parsedRes.category}, note="${parsedRes.note}"`
  );
}

// Extra regression cases: yesterday time & time before amount
const yesterdayRes = fallbackParseExpense("yesterday 8 pm 220 biryani", fixedNow);
assert.ok(yesterdayRes);
assert.equal(yesterdayRes.amount_inr, 220);
assert.equal(yesterdayRes.spent_at, `${ctx.yesterdayKey}T20:00:00+05:30`);
console.log(
  `PASS | "yesterday 8 pm 220 biryani" -> amount_inr=${yesterdayRes.amount_inr}, spent_at=${yesterdayRes.spent_at}`
);

const timeFirstRes = fallbackParseExpense("around 9:26 am 150 auto", fixedNow);
assert.ok(timeFirstRes);
assert.equal(timeFirstRes.amount_inr, 150);
assert.equal(timeFirstRes.spent_at, `${ctx.todayKey}T09:26:00+05:30`);
console.log(
  `PASS | "around 9:26 am 150 auto" -> amount_inr=${timeFirstRes.amount_inr}, spent_at=${timeFirstRes.spent_at}`
);

if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
console.log("All 6 parser verification cases passed!");
