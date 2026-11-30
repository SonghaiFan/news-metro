import { ArticleCard } from "@/client/features/read/ArticleCard";
import { InspectorBackLink, InspectorFooter } from "@/client/shared/InspectorPanel";
import { LABEL, NOTE } from "@/components/ui";

function SummaryIcon({ type }) {
  if (type === "routes") return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
    <circle cx="6" cy="17" r="2.25" /><circle cx="12" cy="6" r="2.25" /><circle cx="18" cy="17" r="2.25" />
    <path d="m7.2 15.1 3.6-7M13.2 8.1l3.6 7" />
  </svg>;
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
    <path d="M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4" /><path d="M8 12h8M12 8v8" />
  </svg>;
}

export function JourneyContextPanel({
  stories = [],
  showStories = true,
  onSelectStory = null,
  onOpenStory = null,
  onOpenAllStories = null,
  previous = null,
  mapRelations = null,
  direction = "back",
}) {
  if (showStories) {
    const article = stories[0];
    return <section className="flex min-h-full flex-col" aria-label="Article preview">
      {onOpenAllStories ? <div className="flex justify-end px-2 pt-0.5">
        <button type="button" onClick={onOpenAllStories} aria-label="Expand articles" className="grid size-8 place-items-center border-0 bg-transparent text-ink">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
        </button>
      </div> : null}
      <div className="w-full [container-name:story-feed] [container-type:inline-size]"><div className="frank-article-feed news-feed-view pb-0">
        {article ? <ArticleCard article={article} art={article.image_url ? "thumb" : "none"}
          role="brief" span={4} mapVisible mapRelations={mapRelations}
          onOpenOnMap={onSelectStory} onOpenArticle={onOpenStory} />
          : <p className={`${NOTE} px-4 py-3`}>Select an article on the map.</p>}
      </div></div>
      {previous ? <InspectorFooter>
        {direction === "back" ? <InspectorBackLink label="Read" detail="Map options" onClick={previous.onOpen} />
          : <button type="button" className="flex min-h-9 w-full items-center justify-between border-0 bg-transparent p-0 text-sm font-semibold text-accent-deep" onClick={previous.onOpen}>Read another way <span aria-hidden="true">→</span></button>}
      </InspectorFooter> : null}
    </section>;
  }
  return previous ? <section aria-label={`${previous.label} summary`}>
    <button type="button" onClick={previous.onOpen}
      aria-label={previous.actionLabel}
      className="group flex min-h-[3.8rem] w-full items-start gap-3 border-x-0 border-t-0 border-b border-line bg-transparent px-4 py-3 text-left text-ink hover:bg-control focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink">
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center border border-line bg-panel text-ink transition-colors group-hover:border-ink" aria-hidden="true">
        <SummaryIcon type={previous.icon} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`${LABEL} block`}>{previous.label}</span>
        {previous.details?.length ? <span className={`${NOTE} mt-0.5 block leading-snug`}>{previous.details.join(" · ")}</span> : null}
      </span>
      <span className="mt-0.5 grid size-7 shrink-0 place-items-center border border-transparent text-accent-deep transition-colors group-hover:border-accent-deep" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M19 12H6M10 7l-5 5 5 5" /></svg>
      </span>
    </button>
  </section> : null;
}
