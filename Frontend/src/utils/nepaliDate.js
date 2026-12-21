import { ADToBS, BSToAD } from "bikram-sambat-js";

export const NEPAL_TZ = "Asia/Kathmandu";
export const NEPAL_OFFSET = "+05:45";

export const NEPALI_MONTHS = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];

const adDatePartFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: NEPAL_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const bsTimeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: NEPAL_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

const adWeekdayFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: NEPAL_TZ,
  weekday: "long",
});

const pad2 = (n) => String(n).padStart(2, "0");

/** Extract YYYY-MM-DD (AD) in Nepal time from a Date, ISO string, or YYYY-MM-DD string. */
export const toNepalAdDateString = (input) => {
  if (!input) return "";
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    if (/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  return adDatePartFmt.format(d);
};

/**
 * Convert AD Date / ISO string / YYYY-MM-DD -> BS "YYYY-MM-DD" (e.g. "2083-09-06").
 * Preserves legacy BS strings that were previously stored directly in MongoDB Date fields (year 2050-2100).
 */
export const adToBs = (adInput) => {
  const adStr = toNepalAdDateString(adInput);
  if (!adStr) return "";
  const year = Number(adStr.slice(0, 4));
  if (year >= 2050 && year <= 2100) {
    return adStr; // already a BS date saved in legacy records
  }
  try {
    return ADToBS(adStr);
  } catch {
    return "";
  }
};

/** Convert BS "YYYY-MM-DD" -> AD "YYYY-MM-DD". Returns "" if invalid or out of range. */
export const bsToAd = (bsStr) => {
  if (!bsStr || typeof bsStr !== "string") return "";
  const trimmed = bsStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return "";
  try {
    const ad = BSToAD(trimmed);
    const [y, m, d] = ad.split("-").map(Number);
    return `${y}-${pad2(m)}-${pad2(d)}`;
  } catch {
    return "";
  }
};

/** Today's date in Nepal time as BS "YYYY-MM-DD". */
export const todayBs = () => adToBs(new Date());

/**
 * Format an AD Date / ISO string / YYYY-MM-DD as a readable Nepali BS date string.
 * - "medium" (default): "06 Poush 2083"
 * - "short": "06 Poush"
 * - "numeric": "2083-09-06"
 */
export const formatBsDate = (input, style = "medium") => {
  const bs = adToBs(input);
  if (!bs) return "-";
  if (style === "numeric") return bs;
  const [y, m, d] = bs.split("-");
  const monthName = NEPALI_MONTHS[Number(m) - 1] || m;
  if (style === "short") return `${d} ${monthName}`;
  return `${d} ${monthName} ${y}`;
};

/** Format an AD Date / ISO datetime as Nepali BS date + Nepal time, e.g. "06 Poush 2083, 10:15 PM". */
export const formatBsDateTime = (input) => {
  if (!input) return "-";
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "-";
  const bs = formatBsDate(d, "medium");
  return `${bs}, ${bsTimeFmt.format(d)}`;
};

/** Format weekday name in Nepal time (e.g. "Monday"). */
export const formatNepalWeekday = (input) => {
  if (!input) return "-";
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "-";
  return adWeekdayFmt.format(d);
};

