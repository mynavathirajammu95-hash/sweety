import { MIN_VALUE, MAX_VALUE, todayString } from './constants';

// Same messages as the API. The API checks everything again, so these are only for quick feedback.
export function validateReadingForm({ reading_date, slot, value }, today = todayString()) {
  const errors = {};
  const text = String(value ?? '').trim();

  if (text === '') {
    errors.value = 'Please enter a glucose value.';
  } else if (!/^\d+$/.test(text) || Number(text) < MIN_VALUE || Number(text) > MAX_VALUE) {
    errors.value = /^\d+\.\d+$/.test(text)
      ? 'Value must be a whole number.'
      : `Value must be between ${MIN_VALUE} and ${MAX_VALUE} mg/dl.`;
  }

  if (!reading_date) {
    errors.reading_date = 'Please choose a date.';
  } else if (reading_date > today) {
    errors.reading_date = 'Date cannot be in the future.';
  }

  if (!slot) {
    errors.slot = 'Please choose a time slot.';
  }

  return errors;
}
