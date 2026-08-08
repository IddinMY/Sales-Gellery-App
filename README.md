# Skyline Sales Gallery

A mobile-first web app for Malaysian property sales agents: viewing
appointments, sales gallery duty rosters, mall fair events, and a live
"who's at the gallery now" board for handing walk-in clients between galleries.

## Quick start

```bash
npm install
cp .env.example .env
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Then open http://localhost:3000.

| Role  | Email                          | Password      |
| ----- | ------------------------------ | ------------- |
| Admin | `admin@skylineproperties.my`   | `password123` |
| Agent | `faizal@skylineproperties.my`  | `password123` |

Other seeded agents use the same password: `weiming`, `priya`, `sokcheng`,
`hafiz`, `sarah`, `ravi`, `kahwai` (all `@skylineproperties.my`).

## Stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS v4**
- **Prisma 7** on **SQLite** via the `better-sqlite3` driver adapter
- **Server Actions** for every mutation — there is no REST layer
- Auth is email + password: bcrypt hashes, a signed JWT in an httpOnly cookie

## Features

### Viewing appointments

Agents book a viewing by picking project → sales gallery → date → start time →
duration → client name and phone. Statuses are Upcoming, Completed, Cancelled
and No-show. Agents see their own bookings; admins see the whole agency.

Each gallery has a **viewing capacity** (how many viewings may overlap there at
once). Booking is refused when an overlapping window is already at capacity,
naming the agents who hold the slots.

`/appointments/calendar` shows one gallery's day: who is on duty, the day's
bookings, and a half-hour availability grid showing `booked/capacity`.

### Duty roster

Admins bulk-create shifts across a date range (morning 9:30–2:00, evening
2:00–6:30, or full day), either assigned to an agent or posted as **open**.
Re-running the same range skips shifts that already exist rather than
duplicating them.

Open shifts are claimed first-come-first-serve. The claim is a conditional
`UPDATE ... WHERE agentId IS NULL`, so two agents tapping simultaneously cannot
both win — the loser is told someone beat them to it.

Agents can hand a duty to a specific colleague via a **swap request**, which
only takes effect once that colleague accepts. Accepting re-checks that the
requester still holds the shift, so a stale request cannot steal a duty that
has since moved on.

### Events

Admins create a mall fair or roadshow with a date range and a per-day slot
template (start, end, agents needed). Agents sign up for the slots they want;
remaining capacity is shown per slot and a full slot is disabled. Sign-up is
capacity-checked inside a transaction and backed by a unique index on
`(slotId, agentId)`.

### Who's at the gallery now

`/board` groups every gallery by project and shows whether it is **open**,
**closed**, or **unstaffed** right now, with the duty agent's name, phone, and
a `https://wa.me/<number>` hand-over link. It also lists who is at an event
today. The page refreshes itself every 60 seconds and pauses while the tab is
backgrounded.

Status precedence, highest first:

1. someone checked in and has not checked out → **open (confirmed)**
2. the shift covering now was already checked out of → **closed (left early)**
3. a shift covers now and has an agent → **open (per schedule)**
4. a shift covers now but nobody claimed it → **unstaffed**
5. otherwise → **closed**

The schedule is the plan; the duty agent's check-in is what actually happened,
so a check-in always overrides the roster.

## Design notes

### Dates and times are strings

Every date is a `"YYYY-MM-DD"` string and every time an `"HH:mm"` string, in
Malaysia local time. The whole agency operates in one timezone, and storing
`DateTime` in SQLite would silently normalise to UTC — which makes "today's
duty" wrong for the eight hours after midnight UTC. ISO strings also sort and
compare lexicographically, so ordering, overlap checks, and "is now inside this
shift" are plain string comparisons. See `lib/time.ts`.

`Appointment.endTime` is denormalised from `startTime + durationMins` so
overlap detection is a single indexed range query.

### Phone numbers

Stored normalised as `60123456789` — exactly what `wa.me` expects. Agents can
type `012-345 6789`, `0123456789`, or `+60 12 345 6789`. See `lib/phone.ts`.

### Statuses are strings, not enums

SQLite has no native enum type. The permitted values live in
`lib/constants.ts` as `as const` arrays with derived TypeScript union types, so
they are still checked at compile time.

### Forms are controlled

React 19 resets uncontrolled fields once a form action settles. Any form that
can come back with a validation error therefore holds its values in state —
otherwise a rejected booking would wipe the client details the agent just
typed, and a mistyped password would silently clear the email.

## Moving to Postgres

1. Change `datasource db { provider }` in `prisma/schema.prisma` to
   `postgresql` and point `DATABASE_URL` at your database.
2. Swap the adapter in `lib/db.ts` for `@prisma/adapter-pg`.
3. `npx prisma migrate dev`.

Nothing in the app layer reads SQLite-specific behaviour. Optionally convert
the status columns to real Postgres enums at that point.

## Project layout

```
app/
  (auth)/login              sign in
  (app)/                    authenticated shell — header + bottom nav
    page.tsx                dashboard
    appointments/           list · new · detail · gallery calendar
    roster/                 by day · open · mine · admin create · swaps
    events/                 list · detail with sign-up · admin create
    board/                  who's at the gallery now
    admin/                  projects · galleries · agents
  actions/                  server actions, grouped by domain
components/                 UI primitives, icons, shared cards
lib/                        db, auth, time, phone, duty status, constants
prisma/                     schema, migrations, seed
```

## Scripts

| Command              | What it does                                  |
| -------------------- | --------------------------------------------- |
| `npm run dev`        | Development server                            |
| `npm run build`      | Generate the Prisma client and build          |
| `npm run db:migrate` | Create and apply a migration                  |
| `npm run db:seed`    | Reset the demo data                           |
| `npm run db:reset`   | Drop, re-migrate, and re-seed                 |
| `npm run db:studio`  | Browse the database in Prisma Studio          |
| `npm run typecheck`  | `tsc --noEmit`                                |
| `npm run lint`       | ESLint                                        |

Re-running `npm run db:seed` anchors today's duty shifts and event slots around
the current clock time, so the board demonstrates every state — open,
unstaffed, closed early, no duty — whenever you seed it.

## Security note

`.env.example` ships a placeholder `AUTH_SECRET` for local development. Generate
a real one before deploying anywhere:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
