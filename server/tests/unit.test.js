process.env.NODE_ENV = 'test';
process.env.TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://unused';

const { validateReading, MESSAGES } = require('../src/validation');
const { isValidDateString, monthToDateRange, previousMonthRange, todayInTimeZone } = require('../src/dates');

const TODAY = '2026-10-15';
const valid = { reading_date: '2026-10-15', slot: 'after_lunch', value: 140 };

describe('validateReading', () => {
  test('accepts a valid reading', () => {
    expect(validateReading(valid, TODAY)).toEqual({ errors: null, reading: valid });
  });

  test('accepts a numeric string and converts it to a number', () => {
    expect(validateReading({ ...valid, value: '95' }, TODAY).reading.value).toBe(95);
  });

  test.each([undefined, null, '', '   '])('value %p is required', (value) => {
    expect(validateReading({ ...valid, value }, TODAY).errors.value).toBe(MESSAGES.valueRequired);
  });

  test.each([39, 601, -5, 'abc'])('value %p is outside 40-600', (value) => {
    expect(validateReading({ ...valid, value }, TODAY).errors.value).toBe(MESSAGES.valueRange);
  });

  test.each([40, 600])('boundary value %p is allowed', (value) => {
    expect(validateReading({ ...valid, value }, TODAY).errors).toBeNull();
  });

  test('decimal values are rejected', () => {
    expect(validateReading({ ...valid, value: 120.5 }, TODAY).errors.value).toBe(MESSAGES.valueWhole);
  });

  test('future dates are rejected, today is allowed', () => {
    expect(validateReading({ ...valid, reading_date: '2026-10-16' }, TODAY).errors.reading_date).toBe(
      MESSAGES.dateFuture
    );
    expect(validateReading({ ...valid, reading_date: TODAY }, TODAY).errors).toBeNull();
  });

  test('unknown slot is rejected', () => {
    expect(validateReading({ ...valid, slot: 'midnight' }, TODAY).errors.slot).toBe(MESSAGES.slotInvalid);
  });
});

describe('date helpers', () => {
  test('isValidDateString rejects impossible dates', () => {
    expect(isValidDateString('2026-02-28')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('15-10-2026')).toBe(false);
  });

  test('month-to-date range matches the assignment example', () => {
    expect(monthToDateRange('2026-10-15')).toEqual({ from: '2026-10-01', to: '2026-10-15' });
  });

  test('monthly range is the whole previous month', () => {
    expect(previousMonthRange('2026-10-15')).toEqual({ from: '2026-09-01', to: '2026-09-30' });
  });

  test('monthly range handles January and leap years', () => {
    expect(previousMonthRange('2026-01-10')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(previousMonthRange('2028-03-05')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  test('today depends on the time zone', () => {
    const now = new Date('2026-10-15T20:00:00Z'); // 1:30 am on 16 Oct in India
    expect(todayInTimeZone('UTC', now)).toBe('2026-10-15');
    expect(todayInTimeZone('Asia/Kolkata', now)).toBe('2026-10-16');
  });
});
