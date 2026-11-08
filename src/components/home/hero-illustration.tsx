/** Decorative mini heatmap: five people's availability converging on one bright slot. */
const LEVELS = [
  [0, 1, 1, 2, 1, 0],
  [1, 2, 3, 3, 2, 1],
  [1, 3, 5, 4, 3, 1],
  [0, 2, 4, 4, 2, 0],
  [0, 1, 2, 1, 1, 0],
];
const HEAT = ["bg-heat-0", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4", "bg-heat-5"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function HeroIllustration() {
  return (
    <div aria-hidden className="relative w-full max-w-sm rounded-2xl border border-border bg-surface/80 p-4 shadow-lift backdrop-blur">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold text-muted">Group availability</span>
        <span className="flex -space-x-1.5">
          {["AL", "BK", "CM", "DR", "EV"].map((initials, i) => (
            <span
              key={initials}
              className="grid size-6 place-items-center rounded-full border-2 border-surface bg-primary-soft text-[9px] font-bold text-primary"
              style={{ zIndex: 5 - i }}
            >
              {initials}
            </span>
          ))}
        </span>
      </div>
      <div className="grid grid-cols-6 gap-1">
        {DAYS.map((day) => (
          <span key={day} className="pb-1 text-center text-[10px] font-medium text-muted uppercase">
            {day}
          </span>
        ))}
        {LEVELS.flatMap((row, r) =>
          row.map((level, c) => (
            <span
              key={`${r}-${c}`}
              className={`h-6 rounded-md ${HEAT[level]} ${level === 5 ? "ring-2 ring-accent ring-offset-2 ring-offset-surface" : ""}`}
            />
          )),
        )}
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-xs">
        <span className="size-2 rounded-full bg-accent" />
        <span className="font-semibold text-accent-strong">Wed 3:00 PM works for all 5</span>
      </div>
    </div>
  );
}
