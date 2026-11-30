const express = require('express');
const db = require('../db');
const config = require('../config');
const requireAuth = require('../middleware/auth');
const { validateReading } = require('../validation');
const { isValidDateString, todayInTimeZone } = require('../dates');
const { SLOT_KEYS, SLOT_LABELS, MAX_READINGS_PER_DAY } = require('../constants');

const router = express.Router();
router.use(requireAuth);

const COLUMNS = 'id, reading_date, slot, value, created_at, updated_at';

function withLabel(row) {
  return { ...row, slot_label: SLOT_LABELS[row.slot] };
}

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Checks the two rules that need the database:
 *  - maximum 4 readings per day
 *  - only one reading per slot per day
 * `excludeId` skips the reading being edited.
 * Returns an error message, or null when everything is fine.
 */
async function checkDayRules(userId, { reading_date: date, slot }, excludeId = null) {
  const { rows } = await db.query(
    `SELECT slot FROM readings
      WHERE user_id = $1 AND reading_date = $2 AND ($3::int IS NULL OR id <> $3)`,
    [userId, date, excludeId]
  );
  if (rows.length >= MAX_READINGS_PER_DAY) {
    return `You can add only ${MAX_READINGS_PER_DAY} readings per day.`;
  }
  if (rows.some((r) => r.slot === slot)) {
    return duplicateMessage(slot);
  }
  return null;
}

// "You already have an After lunch reading..." / "...a Morning (fasting) reading..."
function duplicateMessage(slot) {
  const label = SLOT_LABELS[slot];
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
}

// GET /api/readings?date=YYYY-MM-DD  or  ?from=&to=   plus optional ?page=1&limit=20
router.get('/', async (req, res, next) => {
  try {
    const { date, from, to } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    for (const [name, val] of Object.entries({ date, from, to })) {
      if (val !== undefined && !isValidDateString(val)) {
        return res.status(400).json({ error: `"${name}" must be a valid date (YYYY-MM-DD).` });
      }
    }

    const where = ['user_id = $1'];
    const params = [req.userId];
    if (date) {
      params.push(date);
      where.push(`reading_date = $${params.length}`);
    }
    if (from) {
      params.push(from);
      where.push(`reading_date >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      where.push(`reading_date <= $${params.length}`);
    }
    const whereSql = where.join(' AND ');

    const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM readings WHERE ${whereSql}`, params);
    const total = countResult.rows[0].total;

    params.push(SLOT_KEYS);
    const slotsParam = `$${params.length}`;
    params.push(limit, (page - 1) * limit);
    const { rows } = await db.query(
      `SELECT ${COLUMNS} FROM readings WHERE ${whereSql}
        ORDER BY reading_date DESC, array_position(${slotsParam}::text[], slot::text)
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return res.json({
      data: rows.map(withLabel),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/readings
router.post('/', async (req, res, next) => {
  try {
    const today = todayInTimeZone(config.timeZone);
    const { errors, reading } = validateReading(req.body, today);
    if (errors) {
      return res.status(400).json({ error: Object.values(errors)[0], errors });
    }

    const ruleError = await checkDayRules(req.userId, reading);
    if (ruleError) return res.status(409).json({ error: ruleError });

    const { rows } = await db.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
      [req.userId, reading.reading_date, reading.slot, reading.value]
    );
    return res.status(201).json({ data: withLabel(rows[0]) });
  } catch (err) {
    // Two requests at the same moment: the UNIQUE constraint catches it
    if (err.code === '23505') {
      return res.status(409).json({ error: duplicateMessage(req.body.slot) });
    }
    return next(err);
  }
});

// PUT /api/readings/:id
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Reading not found.' });

    const existing = await db.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
    if (existing.rowCount === 0) return res.status(404).json({ error: 'Reading not found.' });

    const today = todayInTimeZone(config.timeZone);
    const { errors, reading } = validateReading(req.body, today);
    if (errors) {
      return res.status(400).json({ error: Object.values(errors)[0], errors });
    }

    const ruleError = await checkDayRules(req.userId, reading, id);
    if (ruleError) return res.status(409).json({ error: ruleError });

    const { rows } = await db.query(
      `UPDATE readings SET reading_date = $1, slot = $2, value = $3, updated_at = NOW()
        WHERE id = $4 AND user_id = $5 RETURNING ${COLUMNS}`,
      [reading.reading_date, reading.slot, reading.value, id, req.userId]
    );
    return res.json({ data: withLabel(rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: duplicateMessage(req.body.slot) });
    }
    return next(err);
  }
});

// DELETE /api/readings/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: 'Reading not found.' });

    const result = await db.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [id, req.userId]);
    if (result.rowCount === 0) return res.status(404).json({ error: 'Reading not found.' });
    return res.status(204).end();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
