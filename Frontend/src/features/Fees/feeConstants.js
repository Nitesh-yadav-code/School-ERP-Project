import { formatBsDate, formatBsDateTime } from "../../utils/nepaliDate";
// Shared constants & helpers for the Fees module (UI side)

export const PAYMENT_MODES = [
    { value: "cash", label: "Cash", needsRef: false },
    { value: "cheque", label: "Cheque", needsRef: true, refLabel: "Cheque Number" },
    { value: "bank", label: "Bank Transfer / Deposit", needsRef: true, refLabel: "Transaction / Voucher No." },
    { value: "esewa", label: "eSewa", needsRef: true, refLabel: "eSewa Transaction ID" },
    { value: "khalti", label: "Khalti", needsRef: true, refLabel: "Khalti Transaction ID" },
    { value: "connectips", label: "ConnectIPS", needsRef: true, refLabel: "ConnectIPS Transaction ID" },
    { value: "upi", label: "UPI", needsRef: false },
    { value: "card", label: "Card / POS", needsRef: false },
    { value: "other", label: "Other", needsRef: false },
];

export const modeLabel = (value) =>
    PAYMENT_MODES.find((m) => m.value === value)?.label || (value ? value.toUpperCase() : "-");

export const NEPAL_TZ = "Asia/Kathmandu";
export const NEPAL_OFFSET = "+05:45";
export const CURRENCY_SYMBOL = "Rs.";

export const formatMoney = (n) =>
    `${CURRENCY_SYMBOL} ${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const formatDate = (d) => formatBsDate(d, "medium");

export const formatDateTime = (d) => formatBsDateTime(d);

const nepalDateFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: NEPAL_TZ, year: "numeric", month: "2-digit", day: "2-digit",
});

/** yyyy-mm-dd of a Date in Nepal time (Asia/Kathmandu) */
export const toDateInput = (date = new Date()) => nepalDateFmt.format(new Date(date));

/** ISO instants for the start and end of a Nepal calendar day (UTC+05:45) */
export const dayBounds = (dateStr) => ({
    from: new Date(`${dateStr}T00:00:00.000${NEPAL_OFFSET}`).toISOString(),
    to: new Date(`${dateStr}T23:59:59.999${NEPAL_OFFSET}`).toISOString(),
});

/** ISO range covering [fromDateStr, toDateStr] inclusive */
export const rangeBounds = (fromStr, toStr) => ({
    from: dayBounds(fromStr).from,
    to: dayBounds(toStr).to,
});

export const DATE_PRESETS = [
    { key: "today", label: "Today" },
    { key: "yesterday", label: "Yesterday" },
    { key: "week", label: "This Week" },
    { key: "month", label: "This Month" },
    { key: "custom", label: "Custom" },
];

/** Returns { from, to } as yyyy-mm-dd in Nepal time (Asia/Kathmandu) for a preset key */
export const presetRange = (key) => {
    const todayStr = toDateInput(new Date());
    const [y, m, d] = todayStr.split("-").map(Number);
    const utcDay = new Date(Date.UTC(y, m - 1, d));
    const fmt = (dt) => dt.toISOString().slice(0, 10);
    switch (key) {
        case "yesterday": {
            const prev = new Date(utcDay);
            prev.setUTCDate(prev.getUTCDate() - 1);
            return { from: fmt(prev), to: fmt(prev) };
        }
        case "week": {
            const start = new Date(utcDay);
            start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // Sunday start (Nepal week)
            return { from: fmt(start), to: todayStr };
        }
        case "month":
            return { from: `${y}-${String(m).padStart(2, "0")}-01`, to: todayStr };
        case "today":
        default:
            return { from: todayStr, to: todayStr };
    }
};

/** Random key that makes a payment submit safe to retry / double click */
export const newIdempotencyKey = () =>
    (typeof crypto !== "undefined" && crypto.randomUUID)
        ? crypto.randomUUID()
        : `k-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
