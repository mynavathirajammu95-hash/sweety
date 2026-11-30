const { SLOT_KEYS, MIN_VALUE, MAX_VALUE } = require('./constants');
const { isValidDateString } = require('./dates');

const MESSAGES = {
  valueRequired: 'Please enter a glucose value.',
  valueWhole: 'Value must be a whole number.',
  valueRange: `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`,
  dateRequired: 'Please choose a date.',
  dateInvalid: 'Please enter a valid date (YYYY-MM-DD).',
  dateFuture: 'Date cannot be in the future.',
  slotInvalid: 'Please choose a time slot.',
};

/**
 * Checks the shape of a reading (no database checks here).
 * @param {object} input  { reading_date, slot, value } from the request body
 * @param {string} today  today's date as 'YYYY-MM-DD'
 * @returns {{ errors: object|null, reading: object|null }}
 */
function validateReading(input = {}, today) {
  const errors = {};
  const { reading_date: date, slot } = input;
  let { value } = input;

  // Value: required, whole number, 40-600
  if (value === undefined || value === null || String(value).trim() === '') {
    errors.value = MESSAGES.valueRequired;
  } else {
    const text = String(value).trim();
    if (!/^-?\d+(\.\d+)?$/.test(text)) {
      errors.value = MESSAGES.valueRange;
    } else if (!Number.isInteger(Number(text))) {
      errors.value = MESSAGES.valueWhole;
    } else if (Number(text) < MIN_VALUE || Number(text) > MAX_VALUE) {
      errors.value = MESSAGES.valueRange;
    } else {
      value = Number(text);
    }
  }

  // Date: required, real date, not in the future
  if (!date) {
    errors.reading_date = MESSAGES.dateRequired;
  } else if (!isValidDateString(date)) {
    errors.reading_date = MESSAGES.dateInvalid;
  } else if (date > today) {
    // 'YYYY-MM-DD' strings compare correctly as text
    errors.reading_date = MESSAGES.dateFuture;
  }

  // Slot: one of the 4 known slots
  if (!SLOT_KEYS.includes(slot)) {
    errors.slot = MESSAGES.slotInvalid;
  }

  if (Object.keys(errors).length > 0) {
    return { errors, reading: null };
  }
  return { errors: null, reading: { reading_date: date, slot, value } };
}

module.exports = { validateReading, MESSAGES };
