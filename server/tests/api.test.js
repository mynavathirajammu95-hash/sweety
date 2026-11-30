// Integration tests: run against a real PostgreSQL test database (TEST_DATABASE_URL).
// The test database is emptied before the tests run.
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');
const migrate = require('../scripts/migrate');

const PAST_DATE = '2026-10-15';

async function registerAndLogin(email) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'password123' });
  return res.body.token;
}

function addReading(token, body) {
  return request(app).post('/api/readings').set('Authorization', `Bearer ${token}`).send(body);
}

let token;

beforeAll(async () => {
  await migrate();
  await db.query('TRUNCATE readings, users RESTART IDENTITY CASCADE');
  token = await registerAndLogin('patient@test.com');
});

afterAll(() => db.pool.end());

describe('auth', () => {
  test('stores the password as a bcrypt hash, not plain text', async () => {
    const { rows } = await db.query('SELECT password_hash FROM users WHERE email = $1', ['patient@test.com']);
    expect(rows[0].password_hash).not.toBe('password123');
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  test('rejects a duplicate email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Again', email: 'patient@test.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  test('logs in with the right password and rejects the wrong one', async () => {
    const ok = await request(app).post('/api/auth/login').send({ email: 'patient@test.com', password: 'password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeDefined();

    const bad = await request(app).post('/api/auth/login').send({ email: 'patient@test.com', password: 'wrong' });
    expect(bad.status).toBe(401);
    expect(bad.body.error).toBe('Invalid email or password.');
  });

  test('readings need a login', async () => {
    const res = await request(app).get('/api/readings');
    expect(res.status).toBe(401);
  });
});

describe('readings validation rules', () => {
  test('value is required', async () => {
    const res = await addReading(token, { reading_date: PAST_DATE, slot: 'after_lunch' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Please enter a glucose value.');
  });

  test('value must be between 40 and 600', async () => {
    const res = await addReading(token, { reading_date: PAST_DATE, slot: 'after_lunch', value: 700 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
  });

  test('date cannot be in the future', async () => {
    const res = await addReading(token, { reading_date: '2999-01-01', slot: 'after_lunch', value: 120 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Date cannot be in the future.');
  });

  test('only one reading per slot per day', async () => {
    const first = await addReading(token, { reading_date: PAST_DATE, slot: 'after_lunch', value: 140 });
    expect(first.status).toBe(201);

    const second = await addReading(token, { reading_date: PAST_DATE, slot: 'after_lunch', value: 150 });
    expect(second.status).toBe(409);
    expect(second.body.error).toBe('You already have an After lunch reading for this date.');
  });

  test('maximum 4 readings per day', async () => {
    const date = '2026-10-10';
    for (const slot of ['morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      // eslint-disable-next-line no-await-in-loop
      const res = await addReading(token, { reading_date: date, slot, value: 120 });
      expect(res.status).toBe(201);
    }
    const fifth = await addReading(token, { reading_date: date, slot: 'after_dinner', value: 130 });
    expect(fifth.status).toBe(409);
    expect(fifth.body.error).toBe('You can add only 4 readings per day.');
  });
});

describe('edit, delete and privacy', () => {
  test('a user cannot see, edit or delete another user’s readings', async () => {
    const other = await registerAndLogin('someone@test.com');
    const created = await addReading(other, { reading_date: PAST_DATE, slot: 'after_dinner', value: 180 });
    const id = created.body.data.id;

    const list = await request(app).get(`/api/readings?date=${PAST_DATE}`).set('Authorization', `Bearer ${token}`);
    expect(list.body.data.map((r) => r.id)).not.toContain(id);

    const edit = await request(app)
      .put(`/api/readings/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reading_date: PAST_DATE, slot: 'after_dinner', value: 100 });
    expect(edit.status).toBe(404);

    const del = await request(app).delete(`/api/readings/${id}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(404);
  });

  test('editing a reading keeps its own slot but blocks moving onto a taken slot', async () => {
    const created = await addReading(token, { reading_date: PAST_DATE, slot: 'morning_fasting', value: 95 });
    const id = created.body.data.id;
    const auth = { Authorization: `Bearer ${token}` };

    const sameSlot = await request(app)
      .put(`/api/readings/${id}`)
      .set(auth)
      .send({ reading_date: PAST_DATE, slot: 'morning_fasting', value: 99 });
    expect(sameSlot.status).toBe(200);
    expect(sameSlot.body.data.value).toBe(99);

    const takenSlot = await request(app)
      .put(`/api/readings/${id}`)
      .set(auth)
      .send({ reading_date: PAST_DATE, slot: 'after_lunch', value: 99 });
    expect(takenSlot.status).toBe(409);

    const del = await request(app).delete(`/api/readings/${id}`).set(auth);
    expect(del.status).toBe(204);
  });

  test('pagination returns page details', async () => {
    const res = await request(app).get('/api/readings?page=1&limit=2').set('Authorization', `Bearer ${token}`);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 2, total: 5, totalPages: 3 });
  });
});

describe('reports', () => {
  test('daily, month-to-date and monthly stats with 1-decimal average', async () => {
    const user = await registerAndLogin('reports@test.com');
    const readings = [
      ['2026-10-15', 'morning_fasting', 100],
      ['2026-10-15', 'after_lunch', 101],
      ['2026-10-03', 'after_dinner', 101],
      ['2026-09-30', 'after_dinner', 200], // previous month
      ['2026-10-16', 'after_dinner', 300], // after the selected date: excluded
    ];
    for (const [reading_date, slot, value] of readings) {
      // eslint-disable-next-line no-await-in-loop
      await addReading(user, { reading_date, slot, value });
    }

    const res = await request(app).get('/api/reports?date=2026-10-15').set('Authorization', `Bearer ${user}`);
    expect(res.status).toBe(200);

    expect(res.body.daily.stats).toEqual({ count: 2, highest: 101, lowest: 100, average: 100.5 });
    expect(res.body.daily.readings.map((r) => r.slot_label)).toEqual(['Morning (fasting)', 'After lunch']);

    expect(res.body.monthToDate.range).toEqual({ from: '2026-10-01', to: '2026-10-15' });
    // (100 + 101 + 101) / 3 = 100.666... -> 100.7
    expect(res.body.monthToDate.stats).toEqual({ count: 3, highest: 101, lowest: 100, average: 100.7 });

    expect(res.body.monthly.range).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(res.body.monthly.stats).toEqual({ count: 1, highest: 200, lowest: 200, average: 200 });
  });

  test('empty report returns zero count and null values', async () => {
    const res = await request(app).get('/api/reports?date=2020-01-15').set('Authorization', `Bearer ${token}`);
    expect(res.body.daily.stats).toEqual({ count: 0, highest: null, lowest: null, average: null });
  });
});
