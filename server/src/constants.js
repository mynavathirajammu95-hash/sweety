// The 4 time slots, in the order they happen during the day.
const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)' },
  { key: 'after_breakfast', label: 'After breakfast' },
  { key: 'after_lunch', label: 'After lunch' },
  { key: 'after_dinner', label: 'After dinner' },
];

const SLOT_KEYS = SLOTS.map((s) => s.key);
const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));

const MIN_VALUE = 40;
const MAX_VALUE = 600;
const MAX_READINGS_PER_DAY = 4;

module.exports = { SLOTS, SLOT_KEYS, SLOT_LABELS, MIN_VALUE, MAX_VALUE, MAX_READINGS_PER_DAY };
