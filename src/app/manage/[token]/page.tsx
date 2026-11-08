import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ManageRoom } from "@/components/manage/manage-room";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui/button";
import { findEventForAdmin } from "@/server/admin-session";
import { eventSlots } from "@/server/events";
import { buildSnapshot } from "@/server/snapshot";

export const metadata: Metadata = { title: "Manage event", robots: { index: false } };

export default async function ManagePage({ params, searchParams }: PageProps<"/manage/[token]">) {
  const { token } = await params;
  const event = await findEventForAdmin(token);
  if (!event) notFound();

  const snapshot = await buildSnapshot(event.id);
  if (!snapshot) notFound();

  return (
    <>
      <SiteHeader>
        <ButtonLink href="/" variant="secondary" size="sm">
          New event
        </ButtonLink>
      </SiteHeader>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <ManageRoom
          adminToken={token}
          slots={eventSlots(event)}
          initialSnapshot={snapshot}
          justCreated={(await searchParams).created === "1"}
        />
      </main>
    </>
  );
}
