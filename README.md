# Overlap: Group Scheduling Starter Kit

Overlap is a production-ready starter kit for "when can everyone meet?" scheduling, built with Next.js, TypeScript, Tailwind CSS, Postgres and Drizzle. An organizer proposes a date range and daily hours, then shares one link. Participants paint their availability on a grid by dragging with a mouse or a finger, and a heatmap of the best overlapping times updates live for everyone over Server-Sent Events. Every person sees the grid in their own time zone, with daylight-saving changes handled correctly through Temporal. When the group has spoken, the organizer locks in the final time and everyone can add it to their calendar with an `.ics` file or a Google Calendar link. There are no accounts and no third-party services: just Postgres.

## Screenshots

| Create an event | Participant view |
| --- | --- |
| ![Home page with the create-event form](docs/screenshots/home.png) | ![Participant page with the live heatmap](docs/screenshots/participant.png) |

| Organizer view | Final time (dark mode) | Mobile (375 px, Tokyo) |
| --- | --- | --- |
| ![Organizer page with best times](docs/screenshots/organizer.png) | ![Final time card in dark mode](docs/screenshots/final-time-dark.png) | ![Mobile view of the heatmap](docs/screenshots/mobile.png) |

> Replace these with screenshots of your own branded build in `docs/screenshots/`.

## Features

- **Create without an account.** Title, optional note, date range (up to 31 days), daily time window, slot length (15/30/60 min), meeting length and time zone.
- **Private admin link.** The organizer gets an unguessable `/manage/<token>` link. Only a SHA-256 hash is stored. The home page remembers links created on that device.
- **Share link for participants.** Participants enter a name, and an httpOnly cookie lets them come back and edit from the same browser.
- **Click-and-drag availability grid** built on Pointer Events, so it works the same with a mouse, a pen or touch. Dragging selects a rectangle, and starting on a filled cell erases. It's keyboard accessible: arrow keys move, Space or Enter toggles. Answers save automatically, with a retry if a save fails.
- **Live heatmap** over Server-Sent Events, fanned out with Postgres `LISTEN/NOTIFY` so it works across many server instances. Counts appear in every cell (not only colour), and hovering or tapping shows who can and can't make a time.
- **Best times.** The top non-overlapping windows for the meeting length, ranked by full attendance, then partial availability, then earliest start.
- **Every viewer sees their own time zone**, auto-detected and changeable. This holds across DST: skipped hours appear as empty cells, repeated hours get their own rows, and a day that crosses the viewer's midnight is split cleanly.
- **Final time and calendar export.** The organizer confirms a time, participants see it live in their own zone, and anyone can download an RFC 5545 `.ics` file or open a prefilled Google Calendar event.
- **Organizer tools:** edit the title, note and meeting length, remove participants, reopen the decision, or delete the event. Open pages are notified instantly.
- **Responsive down to 375 px.** Phones get a "Your times / Group" tab switcher. The UI is accessible (labels, focus rings, ARIA grid semantics, AA contrast), supports dark mode, and has loading, empty and error states throughout.
- **Tests:** Vitest unit and integration tests (DST conversion, overlap scoring, the drag grid in jsdom, services against real Postgres) plus Playwright end-to-end tests, including real touch drags and multi-browser live updates.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Server Actions, Route Handlers) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 with CSS-variable design tokens; Geist and Fraunces fonts, self-hosted |
| Database | PostgreSQL 17 with Drizzle ORM and `postgres.js`; Neon in production |
| Time zones | [`temporal-polyfill`](https://github.com/fullcalendar/temporal-polyfill) (TC39 Temporal) plus `Intl` |
| Realtime | Server-Sent Events + Postgres `LISTEN/NOTIFY` |
| Validation | zod at every server boundary |
| Tests | Vitest (+ Testing Library / jsdom), Playwright |
| CI | GitHub Actions with a Postgres service container |

## Quickstart

Requirements: Node.js 22+ and Docker (for the local Postgres).

```bash
npm install
cp .env.example .env
docker compose up -d          # Postgres on localhost:5435, with an overlap_test database for tests
npm run db:migrate
npm run db:seed               # prints demo participant and admin links
npm run dev                   # http://localhost:3000
```

### Tests

```bash
npx playwright install chromium   # once
npm run lint && npm run typecheck
npm test                          # unit + integration (uses the overlap_test database)
npm run test:e2e                  # builds, starts on :3100, runs Playwright against overlap_test
```

Tests only ever touch `TEST_DATABASE_URL` (default `postgres://postgres:postgres@localhost:5435/overlap_test`). They refuse to run unless that database is on a local host and its name contains `test`.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string for the app, migrations and seed. On Neon, use the pooled URL. |
| `DATABASE_URL_UNPOOLED` | No | Direct connection used only for `LISTEN/NOTIFY` (live updates). On Neon, the unpooled URL. Falls back to `DATABASE_URL`. |
| `DATABASE_POOL_MAX` | No | Max pooled connections per server instance. Default `10`. |
| `APP_URL` | No | Public base URL used in calendar invites. Defaults to the request's origin, which is correct on Vercel. |
| `TEST_DATABASE_URL` | No | Database that tests may wipe. Must be local and named `*test*`. Defaults to the docker compose `overlap_test`. |

## Deploying to Vercel with Neon

1. Push the repository to GitHub and **import it in Vercel** (the framework preset is detected automatically).
2. In the Vercel project, open **Storage → Create → Neon** (Vercel Marketplace) and connect it to the project. This sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) for every environment.
3. Run the migrations against Neon once, and again whenever you add a migration. Either:
   - locally: `DATABASE_URL="<neon unpooled url>" npm run db:migrate`, or
   - automatically: set the Vercel **Build Command** to `npm run db:migrate && npm run build`.
4. Deploy. Live updates use streaming Route Handlers with `maxDuration = 300`. Streams close themselves after about 280 s and browsers reconnect transparently, so they work on Fluid Compute in every plan.

Optionally set `APP_URL` if you serve the app behind a custom proxy. Don't run `db:seed` against production: the demo admin links are public in the source.

## Project structure

```
├── docker-compose.yml          Local Postgres (dev + test databases)
├── drizzle/                    SQL migrations (generated by drizzle-kit)
├── e2e/                        Playwright specs and helpers
├── scripts/                    migrate.ts, seed.ts
├── tests/                      Test database guard, Vitest setup, factories
└── src/
    ├── actions/                Server Actions: organizer.ts, participant.ts (zod-validated)
    ├── app/                    Routes
    │   ├── page.tsx            Landing + create-event form
    │   ├── e/[slug]/           Participant page
    │   ├── manage/[token]/     Organizer page (private admin link)
    │   └── api/events/[slug]/  stream (SSE) and ics (calendar download)
    ├── components/
    │   ├── grid/               TimeGrid frame, PaintGrid (drag select), HeatmapGrid
    │   ├── event/              Participant room: header, best times, responses, final time…
    │   ├── manage/             Organizer room: share card, edit details, danger zone
    │   ├── home/               Create form, recent events, hero illustration
    │   └── ui/                 Button, Field, Card, Alert, CopyField…
    ├── db/                     Drizzle schema, client, migrator
    ├── hooks/                  useLiveEvent (SSE), useAutosave, useViewerTimeZone…
    ├── lib/                    Pure, tested business logic
    │   ├── slots.ts            Event grid → slot instants (DST-aware)
    │   ├── grid-layout.ts      Slot instants → calendar grid in the viewer's zone
    │   ├── overlap.ts          Counts, heat levels, best meeting windows
    │   ├── selection.ts        Drag-rectangle and keyboard selection logic
    │   ├── ics.ts              iCalendar + Google Calendar links
    │   ├── validation.ts       zod schemas
    │   └── format.ts, time-zones.ts
    ├── server/                 Services (events, participants, snapshot), sessions, realtime hub
    └── config.ts               Product name, limits, realtime tuning
```

## How it works

- **Slots are instants.** An event is defined in the organizer's zone (dates × daily window × slot length). `generateSlots` steps through *real* time from each day's start, so every slot is exactly one slot long, including on DST days. Availability rows store `timestamptz` slot starts.
- **Viewers lay those instants out locally.** `layoutGrid` maps each instant to a (local date, wall time) cell in the viewer's zone. Because it starts from absolute instants, it handles any combination of organizer and viewer zones and DST transitions.
- **Live updates.** Every write calls `pg_notify` inside its transaction. Each server instance holds one `LISTEN` connection, coalesces bursts, builds one snapshot per event and pushes it to that instance's SSE clients. Snapshots are versioned, so clients ignore stale pushes.

## Customizing

- **Brand and colours:** change the CSS variables at the top of `src/app/globals.css`. `--primary` is the brand colour, `--accent` highlights best times and the final pick, and `--heat-0…5` is the heatmap ramp. There's a light and a dark set, and components use only these tokens.
- **Name and copy:** `site` in `src/config.ts`. The logo mark is in `src/components/brand.tsx`, and the favicon is `src/app/icon.svg`.
- **Fonts:** `src/app/layout.tsx` (Geist via the `geist` package, Fraunces via `@fontsource-variable/fraunces`) and the `--font-*` tokens in `globals.css`.
- **Limits and options:** `limits` in `src/config.ts` covers max days, participants, slot lengths and max meeting length. The create form and server validation both read from it.
- **Ranking best times:** `findBestWindows` in `src/lib/overlap.ts`. For example, you could prefer business hours or weight required attendees.
- **Grid look and behaviour:** `src/components/grid/`. `TimeGrid` handles the frame, paging and keyboard. `PaintGrid` adds pointer painting and `HeatmapGrid` adds colours and inspection.
- **Calendar invite contents:** `buildIcs` in `src/lib/ics.ts` and the route in `src/app/api/events/[slug]/ics/route.ts`.
- **Adding a field to events:** add the column in `src/db/schema.ts`, run `npm run db:generate`, extend `createEventSchema` in `src/lib/validation.ts`, then add it to the form and to `toPublicEvent` if participants should see it.
- **Accounts or email notifications:** the organizer and participant identities live in `src/server/admin-session.ts` and `src/server/participant-session.ts`. Swap those for your auth provider without touching the scheduling logic.

See [DECISIONS.md](DECISIONS.md) for the reasoning behind defaults that weren't in the brief.

## License

Commercial license — see [LICENSE.md](LICENSE.md). Not for redistribution or resale as source code.
