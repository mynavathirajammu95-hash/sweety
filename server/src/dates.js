// Date helpers. All dates are plain 'YYYY-MM-DD' strings so there are no time-zone surprises.

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function pad(n) {
  return String(n).padStart(2, '0');
}

/** True when the string is a real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Today's date in the given IANA time zone, e.g. 'Asia/Kolkata'. */
function todayInTimeZone(timeZone, now = new Date()) {
  // en-CA formats dates as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** 1st of the month up to the selected date. 2026-10-15 -> 2026-10-01 .. 2026-10-15 */
function monthToDateRange(dateStr) {
  const [y, m] = dateStr.split('-');
  return { from: `${y}-${m}-01`, to: dateStr };
}

/** The whole month before the selected date. 2026-10-15 -> 2026-09-01 .. 2026-09-30 */
function previousMonthRange(dateStr) {
  const [y, m] = dateStr.split('-').map(Number);
  const prevYear = m === 1 ? y - 1 : y;
  const prevMonth = m === 1 ? 12 : m - 1;
  // Day 0 of the current month = last day of the previous month
  const lastDay = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
  return {
    from: `${prevYear}-${pad(prevMonth)}-01`,
    to: `${prevYear}-${pad(prevMonth)}-${pad(lastDay)}`,
  };
}

module.exports = { isValidDateString, todayInTimeZone, monthToDateRange, previousMonthRange };
