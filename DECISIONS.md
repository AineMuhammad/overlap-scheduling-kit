# Decisions

These are the choices I made where the brief left room, and why.

## Platform

- **Next.js 16.4 with Cache Components and Partial Prefetching on**, the framework defaults for new apps. The landing page is fully static; the event and manage pages prerender a shell and stream the data behind a `loading.tsx` skeleton.
- **Node.js runtime only.** SSE and `LISTEN/NOTIFY` need it, and Cache Components doesn't support Edge.
- **The `postgres.js` driver** works with local Postgres, CI and Neon's pooled URL, and it supports `LISTEN`, which Neon's HTTP driver doesn't.
- **`temporal-polyfill`** (FullCalendar's, about 20 KB gzipped) rather than `@js-temporal/polyfill` or date-fns-tz. Temporal models "wall time in a zone" vs "instant" explicitly, which is exactly the DST problem. Node 24 doesn't ship Temporal yet. When runtimes do, swapping the import is the only change.
- **Fonts are self-hosted** from npm packages (Geist, Fraunces), so builds never fetch from Google.

## Time zones

- **The grid is defined in the organizer's zone and stored as instants.** Slots step through real time from each day's window start. On a spring-forward day the window has fewer slots; on a fall-back day it has more. A slot is always exactly the slot length.
- **Times that fall in a DST gap resolve forward** (Temporal's `compatible`). A window from 02:30 on a spring-forward day starts at 03:30. A grid with no slots at all is rejected at creation.
- **Viewer grids are a calendar view:** one column per *local* date and rows ordered by wall time. A viewer whose day crosses midnight relative to the organizer sees the window split across two columns, with a dashed separator where the wall clock jumps. A repeated hour (fall back) gets its own rows, marked "2nd", placed in true chronological order. A skipped hour is shown as hatched empty cells.
- **The viewer's zone is auto-detected** (`Intl`) and can be overridden. The override is stored in `localStorage` and survives reloads. Participants' zones are stored, so the organizer can see where people are.
- **Server-rendered dates use a fixed locale until hydration**, then switch to the browser's, which avoids hydration mismatches. All formatter output normalizes ICU's thin and narrow spaces for the same reason. The grid itself renders only on the client, because the server can't know the viewer's zone.

## Identity and security

- **No accounts.** The organizer is whoever holds the admin link: a 256-bit random token stored as a SHA-256 hash. Admin pages send `Referrer-Policy: no-referrer`, so the token never leaks in a Referer header, and they're marked `noindex`.
- **Participants are identified by an httpOnly cookie per event** (`ov_p_<slug>`, 180 days), also stored hashed. Coming back on another device means joining again under a different name. That's the inherent trade-off of account-free scheduling; passwords or per-person edit links are a straightforward extension.
- **Names are unique per event, ignoring case and whitespace**, so two people can't both answer as "Ana". The error suggests adding an initial.
- **The home page keeps a list of admin links created in that browser** (`localStorage` only), because losing the admin link is the most common failure of account-free tools.
- **All input is validated with zod in Server Actions and Route Handlers**, including slot indices (range, integer, deduplicated). The event's grid is regenerated server-side, so clients can't invent slots.
- **No rate limiting is included.** Writes are bounded by design (one answer per participant, `limits.maxParticipants` = 250 per event). For a public deployment, add Vercel Firewall rate limits on `/` and `/e/*` POSTs.

## Data

- **The grid (dates, hours, slot length, zone) can't be edited after creation**, because availability refers to its slots. Title, note and meeting length can be edited; changing the meeting length only changes the suggestions.
- **"Meeting length" was added to the create form.** The brief lists slot length, but best-time suggestions and the final pick need a duration. It defaults to 1 hour and must be a whole number of slots.
- **A participant's answer is saved as a whole set.** It's idempotent: retries, double-clicks and two tabs can't corrupt it, and a row lock orders concurrent saves.
- **Saves are debounced (450 ms) and serialized client-side.** Changes made during a save are sent once it finishes, a failure offers Retry, and leaving with unsaved changes triggers the browser's "leave site?" prompt.
- **Events are capped at 31 days.** A 31-day, 24-hour, 15-minute grid is about 3,000 slots, comfortably fast to lay out on phones.
- **Daily windows don't cross midnight** (the end must be after the start, and "Midnight" ends the day). Overnight events can be modelled by putting the organizer in a different zone; supporting wrap-around windows is a schema change.
- **There's no automatic expiry.** Old events stay until deleted. Add a scheduled `DELETE FROM events WHERE end_date < now() - interval '90 days'` if you want retention limits.

## Overlap and best times

- **The heatmap shows counts relative to group size** in 5 colour steps, with the number printed in each cell (not colour alone). The legend reads "0/N … N/N available".
- **Best times are windows of the meeting length made of back-to-back slots.** A window never spans the overnight gap between two days' windows. Ranking: people free for the *whole* window, then total partial availability, then the earliest start. Results don't overlap each other, so the top five are real alternatives.
- **The organizer can pick any start** by clicking a heatmap cell, not only a suggestion. The confirm bar shows how many people can make the whole meeting, or explains why the meeting doesn't fit there.

## Realtime

- **Postgres `LISTEN/NOTIFY` fans out to SSE.** It needs no extra service and works across serverless instances. Notifications are sent inside the write's transaction, so they only fire on commit.
- **Pushes are full snapshots, not diffs.** A snapshot is small (slot *indices* per participant; the slot list is sent once with the page), so clients can't drift and reconnects need no catch-up. Bursts are coalesced (120 ms) into one snapshot per instance.
- **Streams close after about 280 s**, under Vercel's 300 s limit, and `EventSource` reconnects (`retry: 2000`). If a stream is closed with an error status, the client retries on its own timer.
- **Organizer actions return the fresh snapshot**, so the admin view updates instantly even if the push is delayed. Versions come from a sequence, so a late, older snapshot never wins.
- **A participant's own row always comes from local state**, so painting is instant and never "snaps back" when an older push arrives mid-drag.

## Calendar export

- **`.ics` files use UTC times** (`DTSTART:…Z`), so every calendar app shows the meeting in the reader's own zone without bundling `VTIMEZONE` data. The UID is stable per event, so re-importing updates the entry. Lines are folded at 75 octets without splitting UTF-8 characters, and text is escaped per RFC 5545.
- **The `.ics` route is public** for anyone with the share link once a final time is set, and returns 404 before that. A Google Calendar link is offered as well. Outlook and Apple Calendar both open the `.ics` file.

## Touch and accessibility

- **The paint grid uses Pointer Events with pointer capture and `elementFromPoint`**, so mouse, pen and touch share one code path. Cells use `touch-action: none` so a finger paints instead of scrolling; the page scrolls by dragging the time column or outside the grid. A browser `pointercancel` discards the stroke instead of committing half of it.
- **Days page horizontally** instead of scrolling: the number of visible columns adapts to the width (at least 50 px each), and both grids stay in step. This keeps 375 px phones free of horizontal scrolling.
- **ARIA grid semantics** with a roving tab stop. Every cell has a full label ("Tue, Nov 10, 3:00 PM EST: 3 of 5 available"). Confirmations (remove participant, delete event, remove me) are inline two-step buttons rather than browser dialogs.

## Testing

- **Integration tests use a real Postgres.** Concurrency and cascade behaviour live in the database, so mocks would prove nothing. Test files run one at a time against one guarded test database.
- **The drag-select grid is tested twice:** in jsdom with simulated pointer streams (paint, erase, cancel, touch, right-click, keyboard), and in Playwright with real mouse drags and Chrome DevTools Protocol touch drags at 375 px.
- **DST is covered** in unit tests (US spring forward and fall back, EU/US mismatch weeks, Lord Howe's 30-minute shift, Kathmandu's +5:45, Tokyo midnight crossing) and end to end (a New York event seen from London across 8 March 2026).
- **e2e runs against a production build** (`next build && next start`), for realistic timing and caching.

## Tooling

- **Port 5435 for local Postgres**, so the kit runs alongside other local Postgres instances.
- **The seed uses fixed demo slugs and admin tokens**, so the manual test checklist can name exact URLs. It replaces only its own demo events.
- **The seed runs with `tsx --conditions=react-server`**, so it can reuse the real services, which are guarded by `server-only`.
