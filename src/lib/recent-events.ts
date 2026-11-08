import { readStorage, writeStorage } from "./browser-storage";

/**
 * Events this browser created, so organizers can find their private admin links again.
 * Stored only in this browser; there are no accounts.
 */
export type RecentEvent = { slug: string; title: string; adminPath: string; createdAt: number };

const STORAGE_KEY = "overlap:recent-events";
const MAX_RECENT = 12;

export function parseRecentEvents(raw: string | null): RecentEvent[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentEvent =>
        typeof item?.slug === "string" &&
        typeof item?.title === "string" &&
        typeof item?.adminPath === "string" &&
        item.adminPath.startsWith("/manage/") &&
        typeof item?.createdAt === "number",
    );
  } catch {
    return [];
  }
}

export function readRecentEventsRaw(): string | null {
  return readStorage(STORAGE_KEY);
}

export function rememberRecentEvent(event: RecentEvent): void {
  const others = parseRecentEvents(readStorage(STORAGE_KEY)).filter((item) => item.slug !== event.slug);
  writeStorage(STORAGE_KEY, JSON.stringify([event, ...others].slice(0, MAX_RECENT)));
}

export function forgetRecentEvent(slug: string): void {
  const remaining = parseRecentEvents(readStorage(STORAGE_KEY)).filter((item) => item.slug !== slug);
  writeStorage(STORAGE_KEY, remaining.length ? JSON.stringify(remaining) : null);
}
