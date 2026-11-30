const express = require('express');
const db = require('../db');
const config = require('../config');
const requireAuth = require('../middleware/auth');
const { SLOT_KEYS, SLOT_LABELS } = require('../constants');
const { isValidDateString, todayInTimeZone, monthToDateRange, previousMonthRange } = require('../dates');

const router = express.Router();
router.use(requireAuth);

/** Highest, lowest, average (1 decimal) and count for a user between two dates (inclusive). */
async function getStats(userId, { from, to }) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int                  AS count,
            MAX(value)                     AS highest,
            MIN(value)                     AS lowest,
            ROUND(AVG(value)::numeric, 1)  AS average
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to]
  );
  const row = rows[0];
  return {
    count: row.count,
    highest: row.highest,
    lowest: row.lowest,
    // pg returns NUMERIC as a string, e.g. "142.3"
    average: row.average === null ? null : Number(row.average),
  };
}

async function getReadingsBetween(userId, { from, to }) {
  const { rows } = await db.query(
    `SELECT id, reading_date, slot, value FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
      ORDER BY reading_date, array_position($4::text[], slot::text)`,
    [userId, from, to, SLOT_KEYS]
  );
  return rows.map((r) => ({ ...r, slot_label: SLOT_LABELS[r.slot] }));
}

function readDate(req, res) {
  const date = req.query.date || todayInTimeZone(config.timeZone);
  if (!isValidDateString(date)) {
    res.status(400).json({ error: 'Please choose a valid date (YYYY-MM-DD).' });
    return null;
  }
  return date;
}

// GET /api/reports?date=YYYY-MM-DD
// Returns the daily, month-to-date and previous-month reports for the selected date.
router.get('/', async (req, res, next) => {
  try {
    const date = readDate(req, res);
    if (!date) return undefined;

    const dailyRange = { from: date, to: date };
    const mtdRange = monthToDateRange(date);
    const monthlyRange = previousMonthRange(date);

    const [dailyStats, dailyReadings, mtdStats, monthlyStats] = await Promise.all([
      getStats(req.userId, dailyRange),
      getReadingsBetween(req.userId, dailyRange),
      getStats(req.userId, mtdRange),
      getStats(req.userId, monthlyRange),
    ]);

    return res.json({
      selectedDate: date,
      daily: { range: dailyRange, stats: dailyStats, readings: dailyReadings },
      monthToDate: { range: mtdRange, stats: mtdStats },
      monthly: { range: monthlyRange, stats: monthlyStats },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/chart?date=YYYY-MM-DD
// All readings from the 1st of the month up to the selected date (for the line chart).
router.get('/chart', async (req, res, next) => {
  try {
    const date = readDate(req, res);
    if (!date) return undefined;
    const range = monthToDateRange(date);
    const readings = await getReadingsBetween(req.userId, range);
    return res.json({ range, readings });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
