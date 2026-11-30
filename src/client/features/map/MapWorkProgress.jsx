import { describeMapWork } from "@/lib/workflow/mapWorkPhases";
import { LABEL, NOTE } from "@/components/ui";

// The wait, drawn as the work it is.
//
// Goal-gradient effect: a wait with a visible finish line is easier to sit
// through than a blank canvas, so every phase is listed with the current one
// marked and the map underneath stays visible and merely dims. The reader can
// see what is being done and how much of it is left, which is the difference
// between waiting and wondering whether the page has died.
export function MapWorkProgress({ work }) {
  const description = describeMapWork(work);
  if (!description) return null;
  return <div
    className="map-work-progress absolute top-1/2 left-1/2 z-20 grid w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 motion-safe:animate-[map-work-in_200ms_ease_both]"
    role="status" aria-live="polite" aria-label={description.title}
  >
    <div className="map-work-card border border-ink bg-[rgba(251,251,248,.97)] px-5 pt-[1.1rem] pb-4 shadow-[6px_6px_0_rgba(23,25,22,.14)]">
      <span className={LABEL}>{description.stepLabel}</span>
      <h2 className="mt-1.5 font-serif text-[1.35rem] leading-[1.05] font-semibold text-balance text-ink">{description.title}</h2>
      <ol className="m-0 mt-3 list-none p-0">
        {description.steps.map(({ label, state }) => <li
          key={label}
          className={`grid grid-cols-[1rem_minmax(0,1fr)] items-baseline gap-x-2 border-t border-ink/15 py-1.5 text-[0.7rem] leading-snug ${
            state === "pending" ? "text-muted opacity-55" : state === "active" ? "font-bold text-ink" : "text-muted"
          }`}
        >
          <span className="text-[0.7rem] text-ink" aria-hidden="true">{state === "done" ? "✓" : state === "active" ? "→" : "·"}</span>
          {label}
        </li>)}
      </ol>
      <p className={`${NOTE} mt-3`}>The map stays on screen while this runs.</p>
    </div>
  </div>;
}
