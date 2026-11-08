import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventRoom } from "@/components/event/event-room";
import { SiteHeader } from "@/components/site-header";
import { eventSlots } from "@/server/events";
import { findEventByRawSlug, getCurrentParticipant } from "@/server/participant-session";
import { buildSnapshot } from "@/server/snapshot";

export async function generateMetadata({ params }: PageProps<"/e/[slug]">): Promise<Metadata> {
  const event = await findEventByRawSlug((await params).slug);
  return { title: event ? event.title : "Event not found", robots: { index: false } };
}

export default async function EventPage({ params }: PageProps<"/e/[slug]">) {
  const event = await findEventByRawSlug((await params).slug);
  if (!event) notFound();

  const [participant, snapshot] = await Promise.all([getCurrentParticipant(event), buildSnapshot(event.id)]);
  if (!snapshot) notFound();

  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <EventRoom
          key={participant?.id ?? "guest"}
          slots={eventSlots(event)}
          initialSnapshot={snapshot}
          me={participant ? { id: participant.id, name: participant.name } : null}
        />
      </main>
    </>
  );
}
