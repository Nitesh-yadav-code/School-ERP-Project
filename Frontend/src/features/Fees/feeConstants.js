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

export const formatMoney = (n) =>
    `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const formatDate = (d) => {
    if (!d) return "-";
    return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

export const formatDateTime = (d) => {
    if (!d) return "-";
    return new Date(d).toLocaleString("en-GB", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
    });
};

/** yyyy-mm-dd of a Date in the user's local time (what <input type="date"> uses) */
export const toDateInput = (date = new Date()) => {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** ISO instants for the start and end of a local calendar day (timezone safe for the API) */
export const dayBounds = (dateStr) => ({
    from: new Date(`${dateStr}T00:00:00`).toISOString(),
    to: new Date(`${dateStr}T23:59:59.999`).toISOString(),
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

/** Returns { from, to } as yyyy-mm-dd for a preset key */
export const presetRange = (key) => {
    const now = new Date();
    const day = (d) => toDateInput(d);
    switch (key) {
        case "yesterday": {
            const y = new Date(now); y.setDate(y.getDate() - 1);
            return { from: day(y), to: day(y) };
        }
        case "week": {
            const s = new Date(now); s.setDate(s.getDate() - s.getDay()); // Sunday start
            return { from: day(s), to: day(now) };
        }
        case "month":
            return { from: day(new Date(now.getFullYear(), now.getMonth(), 1)), to: day(now) };
        case "today":
        default:
            return { from: day(now), to: day(now) };
    }
};

/** Random key that makes a payment submit safe to retry / double click */
export const newIdempotencyKey = () =>
    (typeof crypto !== "undefined" && crypto.randomUUID)
        ? crypto.randomUUID()
        : `k-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
