import { buildIcs, icsFilename } from "@/lib/ics";
import { publicBaseUrl } from "@/server/base-url";
import { findEventByRawSlug } from "@/server/participant-session";

/** Calendar invite for the final time. Public: anyone with the share link may add it. */
export async function GET(request: Request, { params }: RouteContext<"/api/events/[slug]/ics">) {
  const event = await findEventByRawSlug((await params).slug);
  if (!event?.finalStartAt || !event.finalEndAt) {
    return new Response("No final time has been picked for this event yet", { status: 404 });
  }

  const base = publicBaseUrl(request);
  const ics = buildIcs({
    uid: `${event.id}@${new URL(base).host}`,
    title: event.title,
    description: event.description,
    url: `${base}/e/${event.slug}`,
    startMs: event.finalStartAt.getTime(),
    endMs: event.finalEndAt.getTime(),
    stampMs: event.updatedAt.getTime(),
  });

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${icsFilename(event.title)}"`,
      "Cache-Control": "no-store",
    },
  });
}
