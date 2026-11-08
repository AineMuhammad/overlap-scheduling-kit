/** Product-level settings. Change these to rebrand or retune the kit. */
export const site = {
  name: "Overlap",
  tagline: "Find the time that works for everyone — across every time zone.",
};

/** Limits enforced at the server boundary and mirrored in the create form. */
export const limits = {
  titleMax: 120,
  descriptionMax: 1000,
  nameMax: 60,
  maxDays: 31,
  maxParticipants: 250,
  slotOptions: [15, 30, 60] as const,
  maxDurationMinutes: 8 * 60,
};

export const realtime = {
  /** Bursts of saves are coalesced into one snapshot per event within this window. */
  debounceMs: 120,
  heartbeatMs: 20_000,
  /** Streams close before Vercel's 300 s function limit; EventSource reconnects. */
  streamLifetimeMs: 280_000,
  clientRetryMs: 2_000,
};

export const participantCookie = {
  /** One cookie per event, so a browser can take part in many events. */
  name: (slug: string) => `ov_p_${slug}`,
  maxAgeSeconds: 60 * 60 * 24 * 180,
};
