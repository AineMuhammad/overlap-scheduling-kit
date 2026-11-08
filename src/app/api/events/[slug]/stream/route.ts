import { findEventByRawSlug } from "@/server/participant-session";
import { snapshotStreamResponse } from "@/server/realtime/sse";

// Streams are closed by the server before this limit; EventSource then reconnects.
export const maxDuration = 300;

/** Live availability for everyone with the share link. */
export async function GET(request: Request, { params }: RouteContext<"/api/events/[slug]/stream">) {
  const event = await findEventByRawSlug((await params).slug);
  if (!event) return new Response("Event not found", { status: 404 });
  return snapshotStreamResponse(event.id, request.signal);
}
