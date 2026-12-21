export const NEPAL_TZ = "Asia/Kathmandu";
export const NEPAL_OFFSET = "+05:45";
export const CURRENCY_CODE = "NPR";
export const CURRENCY_SYMBOL = "Rs.";

const DATE_PART_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: NEPAL_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Format a Date as YYYY-MM-DD in Nepal time (Asia/Kathmandu). */
export const toNepalDateString = (date = new Date()) => DATE_PART_FMT.format(new Date(date));

/** Start (00:00:00.000) and end (23:59:59.999) UTC Date instants for a YYYY-MM-DD day in Nepal time. */
export const nepalDayBounds = (dateInput = new Date()) => {
  const dateStr =
    typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
      ? dateInput
      : toNepalDateString(dateInput);

  return {
    dateStr,
    start: new Date(`${dateStr}T00:00:00.000${NEPAL_OFFSET}`),
    end: new Date(`${dateStr}T23:59:59.999${NEPAL_OFFSET}`),
  };
};

/** Exact UTC start and end instants for the current (or given) calendar month in Nepal time. */
export const nepalMonthBounds = (date = new Date()) => {
  const [y, m] = toNepalDateString(date).split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  const dd = String(lastDay).padStart(2, "0");

  return {
    start: new Date(`${y}-${mm}-01T00:00:00.000${NEPAL_OFFSET}`),
    end: new Date(`${y}-${mm}-${dd}T23:59:59.999${NEPAL_OFFSET}`),
  };
};

/** Format NPR amount with South Asian (lakh/crore) grouping. */
export const formatNPR = (amount, decimals = 2) =>
  `${CURRENCY_SYMBOL} ${Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  })}`;

const WEEKDAY_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: NEPAL_TZ,
  weekday: "short",
});

/** Approximate current Nepali BS academic year (single 4-digit year, e.g. Dec 2026 -> "2083"). */
export const currentNepalAcademicYear = (date = new Date()) => {
  const [y, m, d] = toNepalDateString(date).split("-").map(Number);
  // New BS year begins mid-April (around April 14 / Baisakh 1)
  const bsStartYear = m > 4 || (m === 4 && d >= 14) ? y + 57 : y + 56;
  return String(bsStartYear);
};

/** Normalizes range formats like "2083-84" or "2083-2084" into a single 4-digit year "2083". */
export const normalizeAcademicYear = (value) => {
  const trimmed = String(value ?? "").trim();
  const match = trimmed.match(/^(\d{4})(?:-\d{2,4})?$/);
  return match ? match[1] : trimmed;
};

/** Returns the last `count` calendar days in Nepal time, oldest first. */
export const lastNDaysNepal = (count = 7, now = new Date()) => {
  const todayStr = toNepalDateString(now);
  const [y, m, d] = todayStr.split("-").map(Number);
  const baseUtc = new Date(Date.UTC(y, m - 1, d));
  const days = [];

  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(baseUtc);
    dt.setUTCDate(dt.getUTCDate() - i);
    const dateStr = dt.toISOString().slice(0, 10);
    const bounds = nepalDayBounds(dateStr);
    days.push({
      dateStr,
      day: WEEKDAY_FMT.format(new Date(`${dateStr}T12:00:00.000${NEPAL_OFFSET}`)),
      start: bounds.start,
      end: bounds.end,
    });
  }

  return days;
};

