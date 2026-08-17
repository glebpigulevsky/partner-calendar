# Our Calendar

A tiny fullstack app for two people to share availability and plan dates.

## Stack

- **Next.js 16** (App Router, TypeScript) — frontend + API in one app
- **SQLite/libSQL** via `@libsql/client` — local dev uses a zero-config file database (`data/app.db`, auto-created and gitignored); production uses [Turso](https://turso.tech) (hosted, free tier)
- **Tailwind CSS v4**

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

> Note: this project has its own `.npmrc` pointing at the public npm registry (the machine-global one points at a corporate registry).

## How it works

- **"I am:" switcher** (top right) — pick which of you is using the app right now. Double-click a name to rename it (do this first: set your two names).
- **Click any day** — set your availability (✅ All day / 🌅 First half / 🌆 Second half / ⛔ Busy, plus an optional note like "free after 6pm"), see your partner's status, and add events.
- **Green-tinted days** — you're both free during the same half of the day. That's date night material.
- **Bars in a day cell** — one bar per partner, split in two: left segment = first half of the day, right = second half. Filled with the partner's color where free, gray where busy. Hover for the note.
- **Events** appear as chips on the calendar and in the editable **Upcoming events** list below (edit / delete inline).

## Data model

SQLite tables (created automatically on first run in `src/lib/db.ts`):

- `users` — the two of you (id, name, color)
- `availability` — one row per user per day: independent `am`/`pm` half-day statuses (`free`/`busy`/unset) + optional note
- `events` — title, date, optional start/end time, notes, who created it

## API

- `GET /api/users`, `PATCH /api/users` — list / rename
- `GET /api/availability?start=&end=`, `PUT /api/availability` — read range / upsert (status `null` clears)
- `GET/POST /api/events`, `PATCH/DELETE /api/events/:id`

## Deploy (Vercel + Turso)

Locally nothing is required — with no env vars set, the app uses `file:data/app.db`. In production, set two env vars (see `.env.example`):

1. **Create the database** (one-time):
   ```bash
   brew install tursodatabase/tap/turso
   turso auth signup                      # sign in with GitHub
   turso db create couple-calendar
   turso db show couple-calendar --url    # → TURSO_DATABASE_URL
   turso db tokens create couple-calendar # → TURSO_AUTH_TOKEN
   ```
2. **Push the repo to GitHub** (private is fine).
3. **Import it at [vercel.com/new](https://vercel.com/new)**, and in the project settings add the two env vars from step 1. Deploy.

Tables are created automatically on the first request. Both of you then use the same Vercel URL from any device.

⚠️ There is no auth yet — anyone with the URL can edit the calendar. Keep the URL private until login is added.

## Post-MVP roadmap

- **Auth**: add [Auth.js (NextAuth)](https://authjs.dev/) with the Google provider — replaces the "I am" switcher with real logins.
- **Google Calendar sync**: with Google OAuth in place, request the `calendar.events` scope and push/pull events via the Google Calendar API.
