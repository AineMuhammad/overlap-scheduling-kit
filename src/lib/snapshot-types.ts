/** Event details everyone with the share link may see. */
export type PublicEvent = {
  slug: string;
  title: string;
  description: string | null;
  timeZone: string;
  startDate: string;
  endDate: string;
  dayStartMinutes: number;
  dayEndMinutes: number;
  slotMinutes: number;
  durationMinutes: number;
  final: { startMs: number; endMs: number } | null;
};

export type ParticipantView = {
  id: string;
  name: string;
  timeZone: string | null;
  /** Indices into the event's slot list. */
  slots: number[];
};

/** The full live state of an event, pushed over SSE after every change. */
export type EventSnapshot = {
  version: number;
  event: PublicEvent;
  participants: ParticipantView[];
};
