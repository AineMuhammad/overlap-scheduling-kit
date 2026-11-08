import { CalendarIcon } from "../icons";
import { ButtonLink } from "../ui/button";

export function EventGone() {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center" role="alert">
      <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent-strong">
        <CalendarIcon className="size-6" />
      </span>
      <h1 className="font-display text-3xl font-semibold">This event was deleted</h1>
      <p className="max-w-sm text-muted">The organizer removed it, along with everyone&rsquo;s availability.</p>
      <ButtonLink href="/">Plan a new event</ButtonLink>
    </div>
  );
}
