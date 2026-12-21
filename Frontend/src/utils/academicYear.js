/**
 * Shared Nepali (BS) single-year academic year constants & helpers.
 * Uses simple 4-digit BS years (e.g. "2081", "2082", "2083") everywhere across the UI.
 */

export const NEPALI_ACADEMIC_YEARS = [
  "2080",
  "2081",
  "2082",
  "2083",
  "2084",
  "2085",
  "2086",
  "2087",
  "2088",
];

/** Normalizes "2083-84" / "2083-2084" to "2083" if encountered. */
export const normalizeAcademicYear = (value) => {
  const trimmed = String(value ?? "").trim();
  const match = trimmed.match(/^(\d{4})(?:-\d{2,4})?$/);
  return match ? match[1] : trimmed;
};

/** Validates a 4-digit academic year (e.g. "2083"). */
export const isValidAcademicYear = (value) => /^\d{4}$/.test(String(value ?? "").trim());

/** Returns the options list ensuring an existing custom/legacy value stays selectable. */
export const getAcademicYearOptions = (currentValue) => {
  const v = String(currentValue ?? "").trim();
  if (v && !NEPALI_ACADEMIC_YEARS.includes(v)) {
    return [v, ...NEPALI_ACADEMIC_YEARS];
  }
  return NEPALI_ACADEMIC_YEARS;
};

