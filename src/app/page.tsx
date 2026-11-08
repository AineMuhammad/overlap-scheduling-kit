import { CreateEventForm } from "@/components/home/create-event-form";
import { HeroIllustration } from "@/components/home/hero-illustration";
import { RecentEvents } from "@/components/home/recent-events";
import { GlobeIcon, LockIcon, PaintIcon, SparkleIcon } from "@/components/icons";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card } from "@/components/ui/feedback";

const features = [
  { icon: PaintIcon, title: "Paint your week", text: "Drag across the times you're free, with a mouse or a finger." },
  { icon: GlobeIcon, title: "Every time zone", text: "Each person sees the grid in their own zone, DST included." },
  { icon: SparkleIcon, title: "Live best times", text: "The heatmap and suggestions update the moment anyone responds." },
  { icon: LockIcon, title: "No sign-ups", text: "A share link for the group, a private link for you." },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="relative flex-1">
        <div aria-hidden className="backdrop-glow pointer-events-none absolute inset-x-0 top-0 h-[38rem]" />
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] gap-10 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1fr_28rem] lg:gap-14 lg:pt-16">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-5">
              <p className="w-fit rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
                Group scheduling, without the back-and-forth
              </p>
              <h1 className="font-display text-4xl leading-[1.05] font-semibold text-balance sm:text-6xl">
                Find the time that works for{" "}
                <span className="relative whitespace-nowrap text-primary">
                  everyone
                  <svg aria-hidden viewBox="0 0 200 12" className="absolute -bottom-1.5 left-0 h-2.5 w-full text-accent" preserveAspectRatio="none">
                    <path d="M2 9c40-6 120-8 196-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </span>
                .
              </h1>
              <p className="max-w-xl text-lg text-muted text-pretty">
                Propose a few days, share one link, and watch the overlap appear. Everyone sees times in their own time zone,
                and you send the final invite in a click.
              </p>
            </div>
            <div className="hidden justify-center sm:flex lg:justify-start">
              <HeroIllustration />
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {features.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-primary shadow-card ring-1 ring-border">
                    <Icon className="size-[18px]" />
                  </span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className="text-sm text-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-6">
            <Card className="p-5 shadow-lift sm:p-6">
              <h2 className="mb-5 font-display text-2xl font-semibold">Create an event</h2>
              <CreateEventForm />
            </Card>
            <RecentEvents />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
