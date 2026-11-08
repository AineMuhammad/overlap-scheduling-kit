import { ExternalLinkIcon, LockIcon } from "../icons";
import { ButtonLink } from "../ui/button";
import { CopyField } from "../ui/copy-field";
import { Card, Skeleton } from "../ui/feedback";

export function ShareCard({ shareUrl, adminUrl, slug, ready }: { shareUrl: string; adminUrl: string; slug: string; ready: boolean }) {
  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <div>
        <h2 className="font-display text-xl font-semibold">Share</h2>
        <p className="text-sm text-muted">Anyone with the participant link can add their times.</p>
      </div>
      {ready ? (
        <>
          <CopyField id="share-link" label="Participant link" value={shareUrl} />
          <ButtonLink href={`/e/${slug}`} variant="secondary" size="sm" className="w-fit" target="_blank">
            Open participant page <ExternalLinkIcon className="size-3.5" />
            <span className="sr-only">(opens in a new tab)</span>
          </ButtonLink>
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-accent/40 bg-accent-soft/40 p-3">
            <CopyField id="admin-link" label="Your private admin link" value={adminUrl} />
            <p className="inline-flex items-start gap-1.5 text-xs text-muted">
              <LockIcon className="mt-px size-3.5 shrink-0" />
              Anyone with this link can manage the event. Keep it to yourself.
            </p>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-16" />
          <Skeleton className="h-24" />
        </div>
      )}
    </Card>
  );
}
