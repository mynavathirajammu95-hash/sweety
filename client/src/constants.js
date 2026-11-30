export const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

export const MIN_VALUE = 40;
export const MAX_VALUE = 600;

/** Today's date in the browser's time zone as 'YYYY-MM-DD'. */
export function todayString() {
  return new Date().toLocaleDateString('en-CA');
}

/** '2026-10-15' -> '15 Oct 2026' */
export function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
