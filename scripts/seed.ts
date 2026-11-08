/**
 * Seeds realistic demo data. Safe to re-run: it replaces the demo events each time.
 *
 *   npm run db:seed
 *
 * Demo links are fixed, so you can bookmark them (they're printed at the end). Only seed
 * development databases: anyone who reads this file knows the demo admin links.
 */
import { createHash } from "node:crypto";
import { inArray } from "drizzle-orm";
import { Temporal } from "temporal-polyfill";
import { closeDb, db } from "../src/db";
import { events } from "../src/db/schema";
import { eventSlots, finalizeEvent, type EventRow } from "../src/server/events";
import { joinEvent, saveAvailability } from "../src/server/participants";
import { findBestWindows } from "../src/lib/overlap";
import { hashToken } from "../src/server/tokens";

const APP_URL = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");

/** Deterministic pseudo-random numbers so every seed run looks the same. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
}
const random = seededRandom(2026);

/** A fixed, valid-looking admin token per demo event. */
const demoToken = (key: string) => createHash("sha256").update(`overlap-demo:${key}`).digest("base64url");

type Person = { name: string; timeZone: string; from: number; to: number };

type DemoEvent = {
  key: string;
  slug: string;
  title: string;
  description: string | null;
  timeZone: string;
  startOffsetDays: number;
  days: number;
  dayStartMinutes: number;
  dayEndMinutes: number;
  slotMinutes: number;
  durationMinutes: number;
  people: Person[];
  finalize?: boolean;
};

const demos: DemoEvent[] = [
  {
    key: "offsite",
    slug: "offsitedemo",
    title: "Q1 product offsite planning",
    description: "Kick-off call to agree on dates, venue and agenda for the offsite. Please mark every slot you could make.",
    timeZone: "America/New_York",
    startOffsetDays: 3,
    days: 5,
    dayStartMinutes: 8 * 60,
    dayEndMinutes: 18 * 60,
    slotMinutes: 30,
    durationMinutes: 60,
    people: [
      { name: "Grace Liu", timeZone: "America/New_York", from: 9, to: 17 },
      { name: "Maya Chen", timeZone: "America/Los_Angeles", from: 7, to: 16 },
      { name: "Tomás Álvarez", timeZone: "America/Mexico_City", from: 8, to: 17 },
      { name: "Jonas Weber", timeZone: "Europe/Berlin", from: 9, to: 19 },
      { name: "Lena Kowalski", timeZone: "Europe/Warsaw", from: 10, to: 20 },
      { name: "Sam Okafor", timeZone: "Africa/Lagos", from: 9, to: 18 },
      { name: "Priya Raman", timeZone: "Asia/Kolkata", from: 12, to: 23 },
    ],
  },
  {
    key: "bookclub",
    slug: "bookclubdemo",
    title: "Book club: The Overstory",
    description: "Bring a favourite passage. Video link in the calendar invite.",
    timeZone: "Europe/London",
    startOffsetDays: 1,
    days: 7,
    dayStartMinutes: 18 * 60,
    dayEndMinutes: 22 * 60,
    slotMinutes: 60,
    durationMinutes: 60,
    finalize: true,
    people: [
      { name: "Hannah", timeZone: "Europe/London", from: 18, to: 22 },
      { name: "Diego", timeZone: "Europe/Madrid", from: 19, to: 24 },
      { name: "Amara", timeZone: "Europe/Dublin", from: 17, to: 21 },
      { name: "Oliver", timeZone: "America/Toronto", from: 12, to: 18 },
      { name: "Mei", timeZone: "Europe/Amsterdam", from: 19, to: 23 },
    ],
  },
  {
    key: "design",
    slug: "designdemo",
    title: "Design review sync",
    description: null,
    timeZone: "Asia/Singapore",
    startOffsetDays: 2,
    days: 3,
    dayStartMinutes: 9 * 60,
    dayEndMinutes: 12 * 60,
    slotMinutes: 15,
    durationMinutes: 30,
    people: [],
  },
];

/** Free during local working hours, minus one or two random busy blocks per day. */
function availabilityFor(person: Person, slots: number[], slotMinutes: number): number[] {
  const busy = new Map<string, [number, number][]>();
  return slots.flatMap((ms, index) => {
    const local = Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(person.timeZone);
    const hour = local.hour + local.minute / 60;
    const end = hour + slotMinutes / 60;
    if (hour < person.from || end > person.to) return [];

    const day = local.toPlainDate().toString();
    if (!busy.has(day)) {
      const blocks: [number, number][] = [];
      for (let i = 0; i < 1 + Math.floor(random() * 2); i++) {
        const start = person.from + Math.floor(random() * Math.max(1, person.to - person.from - 1) * 2) / 2;
        blocks.push([start, start + 1 + Math.floor(random() * 3) / 2]);
      }
      if (random() < 0.15) blocks.push([person.from, person.to]); // a fully busy day
      busy.set(day, blocks);
    }
    return busy.get(day)!.some(([from, to]) => hour < to && end > from) ? [] : [index];
  });
}

async function seedEvent(demo: DemoEvent): Promise<EventRow> {
  const today = Temporal.Now.plainDateISO(demo.timeZone);
  const startDate = today.add({ days: demo.startOffsetDays });
  const [event] = await db
    .insert(events)
    .values({
      slug: demo.slug,
      adminTokenHash: hashToken(demoToken(demo.key)),
      title: demo.title,
      description: demo.description,
      timeZone: demo.timeZone,
      startDate: startDate.toString(),
      endDate: startDate.add({ days: demo.days - 1 }).toString(),
      dayStartMinutes: demo.dayStartMinutes,
      dayEndMinutes: demo.dayEndMinutes,
      slotMinutes: demo.slotMinutes,
      durationMinutes: demo.durationMinutes,
    })
    .returning();

  const slots = eventSlots(event);
  const people = [];
  for (const person of demo.people) {
    const { participant } = await joinEvent(event, person.name, person.timeZone);
    const slotIndices = availabilityFor(person, slots, demo.slotMinutes);
    await saveAvailability(event, participant.id, slotIndices, person.timeZone);
    people.push({ id: participant.id, name: person.name, slots: slotIndices });
  }

  if (demo.finalize) {
    const [best] = findBestWindows({ slots, slotMinutes: demo.slotMinutes, durationMinutes: demo.durationMinutes, people });
    if (best) return finalizeEvent(event, best.start);
  }
  return event;
}

async function main() {
  await db.delete(events).where(inArray(events.slug, demos.map((demo) => demo.slug)));
  console.log("Seeded demo events:\n");
  for (const demo of demos) {
    const event = await seedEvent(demo);
    console.log(`  ${event.title} (${demo.people.length} responses${event.finalStartAt ? ", final time picked" : ""})`);
    console.log(`    Participant link: ${APP_URL}/e/${event.slug}`);
    console.log(`    Admin link:       ${APP_URL}/manage/${demoToken(demo.key)}\n`);
  }
}

try {
  await main();
} finally {
  await closeDb();
}
