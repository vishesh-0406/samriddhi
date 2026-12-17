const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number, showPaise = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (showPaise && Math.round(safe * 100) % 100 !== 0) {
    return inrPreciseFormatter.format(safe);
  }
  return inrFormatter.format(Math.round(safe));
}

export function formatISTTime(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(isoDate));
  } catch {
    return "";
  }
}

export function getISTDayKey(isoDate: string): string {
  const d = new Date(isoDate);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d); // YYYY-MM-DD
}

export function getISTMonthKey(isoDate: string): string {
  return getISTDayKey(isoDate).slice(0, 7); // YYYY-MM
}

export function getTodayISTDayKey(): string {
  return getISTDayKey(new Date().toISOString());
}

export function getYesterdayISTDayKey(): string {
  return getISTDayKey(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
}

export function formatDateSectionHeader(dayKey: string): string {
  const todayKey = getTodayISTDayKey();
  const yesterdayKey = getYesterdayISTDayKey();
  const currentYear = todayKey.slice(0, 4);
  const dateObj = new Date(`${dayKey}T12:00:00+05:30`);

  const weekday = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
  }).format(dateObj);

  const dayMonth = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  }).format(dateObj);

  const yearPart = dayKey.slice(0, 4) !== currentYear ? ` ${dayKey.slice(0, 4)}` : "";
  const formatted = `${weekday}, ${dayMonth}${yearPart}`;

  if (dayKey === todayKey) return `Today · ${formatted}`;
  if (dayKey === yesterdayKey) return `Yesterday · ${formatted}`;
  return formatted;
}

export function getRecentISTDays(
  count = 7
): Array<{ key: string; weekdayShort: string; dayNum: string }> {
  const days: Array<{ key: string; weekdayShort: string; dayNum: string }> = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const dt = new Date(now - i * 24 * 60 * 60 * 1000);
    const key = getISTDayKey(dt.toISOString());
    const weekdayShort = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
    }).format(dt);
    const dayNum = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
    }).format(dt);
    days.push({ key, weekdayShort, dayNum });
  }
  return days;
}

export function getDayGroupLabel(isoDate: string): "Today" | "Yesterday" | "Earlier" {
  const todayKey = getTodayISTDayKey();
  const yesterdayKey = getYesterdayISTDayKey();
  const targetKey = getISTDayKey(isoDate);

  if (targetKey === todayKey) return "Today";
  if (targetKey === yesterdayKey) return "Yesterday";
  return "Earlier";
}

export function getDaysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function formatISTDateShort(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
    }).format(new Date(isoDate));
  } catch {
    return "";
  }
}
