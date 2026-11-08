import { SiteHeader } from "@/components/site-header";
import { ArrowLeftIcon, CalendarIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative flex flex-1 flex-col items-center justify-center gap-6 px-4 py-20 text-center">
        <div aria-hidden className="backdrop-glow pointer-events-none absolute inset-x-0 top-0 h-80" />
        <span className="relative grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
          <CalendarIcon className="size-6" />
        </span>
        <div className="relative flex flex-col gap-2">
          <p className="font-mono text-sm tracking-widest text-accent-strong">404</p>
          <h1 className="font-display text-3xl font-semibold">We couldn&rsquo;t find that event</h1>
          <p className="max-w-sm text-muted text-balance">
            The link may be mistyped, or the organizer deleted the event. Admin links only work exactly as they were shared.
          </p>
        </div>
        <ButtonLink href="/" className="relative">
          <ArrowLeftIcon /> Back to home
        </ButtonLink>
      </main>
    </>
  );
}
