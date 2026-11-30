# Sweety – Blood Glucose Tracker

Sweety is a small web app where a diabetes patient records up to **4 blood glucose readings a day** and sees **daily, month-to-date and monthly reports**.

- **Backend:** Node.js + Express REST API, PostgreSQL (`pg`), bcrypt, JWT
- **Frontend:** React (Vite), React Router, Recharts
- **Tests:** Jest + Supertest (API), Vitest + React Testing Library (frontend)

![Dashboard](docs/screenshots/2-dashboard.png)

---

## Features

**Required**
- Sign up and log in. Passwords are hashed with bcrypt and never stored as plain text.
- Each user sees and changes only their own readings.
- Add, view, edit and delete readings (date, time slot, value in mg/dl).
- All validation rules, checked on the server and shown clearly in the UI:

  | Rule | Message |
  |---|---|
  | Value is required | Please enter a glucose value. |
  | Whole number between 40 and 600 | Value must be between 40 and 600 mg/dl. |
  | One reading per slot per day | You already have an After lunch reading for this date. |
  | Maximum 4 readings per day | You can add only 4 readings per day. |
  | Date cannot be in the future | Date cannot be in the future. |

- Reports with highest, lowest, average (1 decimal) and count, plus a friendly empty state:
  - **Daily**: the selected date, with each reading and its slot
  - **Month-to-date**: 1st of the month to the selected date
  - **Monthly**: the whole previous month

**Bonus tasks done**
- Pagination on `GET /api/readings?page=1&limit=20`
- Line chart of the month's readings (Recharts)
- `docker-compose.yml` that starts PostgreSQL
- Frontend tests with React Testing Library for the reading form

---

## Project structure

```
sweety/
├── server/                 Express API
│   ├── db/schema.sql       Tables and constraints
│   ├── scripts/            migrate.js, seed.js
│   ├── src/
│   │   ├── routes/         auth.js, readings.js, reports.js
│   │   ├── middleware/     auth.js (JWT check)
│   │   ├── validation.js   Reading validation rules
│   │   └── dates.js        Date-range helpers for reports
│   └── tests/              unit.test.js, api.test.js
├── client/                 React app (Vite)
│   └── src/
│       ├── pages/          AuthPage, Dashboard
│       └── components/     ReadingForm (+ test), ReportCard, GlucoseChart
├── docker-compose.yml      PostgreSQL for local development
└── docs/screenshots/
```

---

## 1. Install

You need **Node.js 20 or newer** and **PostgreSQL 14 or newer** (or Docker Desktop instead of installing PostgreSQL).

Commands below are for **Windows PowerShell**. They also work in macOS/Linux terminals, except `Copy-Item` (use `cp` there).

```powershell
git clone https://github.com/<your-username>/sweety.git
cd sweety

cd server
npm install
Copy-Item .env.example .env

cd ..\client
npm install
Copy-Item .env.example .env
cd ..
```

Open `server\.env` and set `JWT_SECRET` to any long random text. Change `DATABASE_URL` / `TEST_DATABASE_URL` if your PostgreSQL username or password is not `postgres` / `postgres`.

---

## 2. Set up the database

**Option A – Docker (easiest)**

```powershell
docker compose up -d
```

This starts PostgreSQL on port 5432 and creates both databases: `sweety` and `sweety_test`.

**Option B – PostgreSQL installed on your computer**

```powershell
psql -U postgres -c "CREATE DATABASE sweety;"
psql -U postgres -c "CREATE DATABASE sweety_test;"
```

(You can also create the two databases in pgAdmin.)

**Then create the tables and the demo data:**

```powershell
cd server
npm run db:migrate
npm run db:seed
```

The seed script creates a demo user with readings for last month and this month:

- **Email:** `demo@sweety.app`
- **Password:** `Demo@1234`

---

## 3. Run the app

Open two terminals.

**Terminal 1 – API** (http://localhost:5000)

```powershell
cd server
npm run dev
```

**Terminal 2 – Frontend** (http://localhost:5173)

```powershell
cd client
npm run dev
```

Open http://localhost:5173 and log in with the demo user, or create a new account.

---

## 4. Run the tests

**API tests** (need the `sweety_test` database; it is emptied on every run)

```powershell
cd server
npm test
```

34 tests: validation rules, date ranges, bcrypt hashing, login, user privacy, edit/delete, pagination and report numbers.

**Frontend tests**

```powershell
cd client
npm test
```

5 tests for the reading form: empty value, out-of-range value, future date, valid submit and the server's "slot already taken" message.

---

## API reference

All `/api/readings` and `/api/reports` routes need the header `Authorization: Bearer <token>`.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` → `{ token, user }` |
| POST | `/api/auth/login` | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/readings` | Own readings. Filters: `date`, `from`, `to`. Pagination: `page`, `limit` (max 100) |
| POST | `/api/readings` | `{ reading_date: "2026-10-15", slot: "after_lunch", value: 140 }` |
| PUT | `/api/readings/:id` | Same body as POST |
| DELETE | `/api/readings/:id` | Delete a reading |
| GET | `/api/reports?date=YYYY-MM-DD` | Daily, month-to-date and monthly reports |
| GET | `/api/reports/chart?date=YYYY-MM-DD` | Readings from the 1st of the month to the date (for the chart) |

Slots: `morning_fasting`, `after_breakfast`, `after_lunch`, `after_dinner`.

Errors return `{ "error": "message" }`, plus `errors: { field: message }` for validation errors. Status codes: `400` invalid input, `401` not logged in, `404` not found (or another user's reading), `409` slot taken or 4 readings already.

---

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login](docs/screenshots/1-login.png) | ![Dashboard](docs/screenshots/2-dashboard.png) |

| Validation error | Empty state |
|---|---|
| ![Error](docs/screenshots/3-error.png) | ![Empty](docs/screenshots/4-empty.png) |

---

## Notes

### Assumptions
- **"Today" uses India time.** The "no future dates" rule compares against today's date in `APP_TIMEZONE` (default `Asia/Kolkata`). Using the server's own clock could wrongly reject today's reading if the server runs in UTC. The browser also blocks future dates in the date picker.
- **Dates are stored as `DATE`, not timestamps,** and sent as `YYYY-MM-DD` strings, so a reading never moves to a different day because of time zones.
- **The 4-per-day rule is checked before the duplicate-slot rule.** There are only 4 slots, so a full day can only be reached by filling every slot. When a day is full the user sees "You can add only 4 readings per day."
- **Rules are enforced twice.** The API checks every rule, and the database also has a `UNIQUE (user_id, reading_date, slot)` constraint and `CHECK` constraints, so two requests at the same moment still can't create a duplicate.
- **"Monthly" means the whole month before the selected date** (selected 15 Oct → 1–30 Sep), as in the assignment example.
- **Decimal values** (e.g. 120.5) are rejected with "Value must be a whole number."
- **Another user's reading returns 404,** not 403, so the API doesn't reveal that the reading exists.
- **Passwords need at least 8 characters.** The assignment didn't set a rule, so I chose this.
- **The login token is kept in `localStorage`.** That's simple and fine for this assignment. See below for what I'd change in production.

### What I'd improve with more time
- Move the token to an httpOnly cookie, and add rate limiting on login.
- Add target ranges (e.g. highlight readings above 180 mg/dl) and a note field on each reading.
- Cache report results in Redis and clear the cache when a reading changes.
- Add a doctor role that can view reports of assigned patients.
- Add end-to-end tests with Playwright, and a CI workflow on GitHub Actions to run all tests on every push.
- Use TypeScript and a migration tool (e.g. node-pg-migrate) as the schema grows.
- Run the API and client in Docker too, not only the database.

### How I built it
I built this with AI-assisted development (Claude), then ran, tested and reviewed every feature myself.
