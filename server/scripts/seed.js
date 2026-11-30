// Creates a demo user with sample readings for last month and this month.
// Usage: npm run db:seed   (safe to run again - it recreates the demo user)
const bcrypt = require('bcrypt');
const db = require('../src/db');
const config = require('../src/config');
const migrate = require('./migrate');
const { SLOT_KEYS } = require('../src/constants');
const { todayInTimeZone, previousMonthRange } = require('../src/dates');

const DEMO_USER = { name: 'Demo Patient', email: 'demo@sweety.app', password: 'Demo@1234' };

// Typical ranges per slot, so the sample data looks realistic
const SLOT_RANGES = {
  morning_fasting: [85, 135],
  after_breakfast: [130, 210],
  after_lunch: [125, 220],
  after_dinner: [120, 200],
};

// Small deterministic random generator, so every seed run produces the same data
let state = 42;
function random() {
  state = (state * 1103515245 + 12345) % 2147483648;
  return state / 2147483648;
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

async function seed() {
  await migrate();

  await db.query('DELETE FROM users WHERE email = $1', [DEMO_USER.email]);
  const hash = await bcrypt.hash(DEMO_USER.password, 10);
  const { rows } = await db.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
    [DEMO_USER.name, DEMO_USER.email, hash]
  );
  const userId = rows[0].id;

  const today = todayInTimeZone(config.timeZone);
  let date = previousMonthRange(today).from; // 1st of last month
  let count = 0;

  while (date <= today) {
    for (const slot of SLOT_KEYS) {
      // Skip about 1 in 6 readings so some days have fewer than 4
      if (random() < 0.17) continue;
      const [min, max] = SLOT_RANGES[slot];
      const value = Math.round(min + random() * (max - min));
      await db.query('INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)', [
        userId,
        date,
        slot,
        value,
      ]);
      count += 1;
    }
    date = addDays(date, 1);
  }

  console.log(`Seeded ${count} readings for ${DEMO_USER.email} (password: ${DEMO_USER.password}).`);
}

seed()
  .then(() => db.pool.end())
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exit(1);
  });
