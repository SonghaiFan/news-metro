export const SEARCH_WINDOW_OPTIONS = Object.freeze([
  { days: 7, label: "Past week" },
  { days: 30, label: "Past month" },
  { days: 90, label: "Past 3 months" },
  { days: 365, label: "Past year" },
]);

export const DEFAULT_SEARCH_WINDOW_DAYS = 30;

export function searchWindowLabel(days) {
  return SEARCH_WINDOW_OPTIONS.find((option) => option.days === days)?.label
    ?? "Past month";
}

export function normalizeSearchWindowDays(value) {
  const days = Number(value);
  return SEARCH_WINDOW_OPTIONS.some((option) => option.days === days)
    ? days
    : DEFAULT_SEARCH_WINDOW_DAYS;
}
