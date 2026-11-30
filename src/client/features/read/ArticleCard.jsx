import { memo, useState } from "react";
import { articleExcerpt } from "@/lib/articles/articleExcerpt";
import { isContentImageSize } from "@/lib/articles/articleImage";
import { mapDebug } from "@/lib/shared/mapDebug";
import { createRelationBarSegments } from "@/lib/map/mapRelations";
import { cx } from "@/components/ui";

const formatter = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

// The frame each art level is cropped into is fixed by CSS per role, so the
// image never has to be measured before the card can settle. Sources rarely
// report image dimensions, so the decoded size is checked once on load and
// an icon-sized file is withdrawn rather than stretched into the frame.
const ArticleImage = memo(function ArticleImage({ src, width, height, priority = false, compactOverlay = false }) {
  const [rejectedSrc, setRejectedSrc] = useState(null);
  if (!src || rejectedSrc === src) return null;
  return <figure className={cx(
    "feed-story-image",
    compactOverlay && "!col-start-2 row-start-1 row-span-2 !block !aspect-square",
  )}>
    <img
      src={src}
      alt=""
      width={Number(width) || 1200}
      height={Number(height) || 675}
      decoding="async"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      referrerPolicy="no-referrer"
      onLoad={({ currentTarget }) => {
        if (!isContentImageSize(currentTarget.naturalWidth, currentTarget.naturalHeight)) {
          setRejectedSrc(src);
        }
      }}
      onError={() => setRejectedSrc(src)}
    />
  </figure>;
});

// Dek budget per role. Briefs and source-only links carry a headline only.
const DEK_BUDGET = {
  lead: { maxSentences: 3, maxChars: 420 },
  secondary: { maxSentences: 2, maxChars: 280 },
  feature: { maxSentences: 2, maxChars: 280 },
  column: { maxSentences: 2, maxChars: 220 },
  wide: { maxSentences: 2, maxChars: 320 },
};

export function ArticleCard({
  article, sourceIndex = 0, role = "brief", span = 4, art = "none", rowEnd = true,
  relationColor: layoutRelationColor, relationGroupStart, relationGroupEnd,
  selectedId, linkedArticleIds = [], hoveredId, frameArticleIds = null, mapRelations,
  mapVisible = false, axisPickPole = null, mapInteractionMode = "preview-edit",
  compactOverlay = false,
  onHoverChange = () => {}, onOpenOnMap = () => {}, onOpenReader = () => {},
  onOpenArticle, onRetryContent = () => {}, elementRef,
}) {
    const [retrying, setRetrying] = useState(false);
    const active = selectedId === article.id;
    const linked = linkedArticleIds.includes(article.id);
    const hovered = hoveredId === article.id;
    const outsideFrame = frameArticleIds ? !frameArticleIds.includes(article.id) : false;
    const relation = mapRelations?.articles?.[article.id] ?? null;
    const tracked = Boolean(relation?.tracked);
    const connected = Boolean(relation?.connected);
    const relationColor = layoutRelationColor ?? relation?.tracks?.[0]?.color ?? null;
    const relationSegments = createRelationBarSegments(relation);
    const contentUnavailable = article.content_status === "unavailable";
    // Preserve this failed card while its retry runs. It only changes once the
    // new article body has actually arrived.
    const showingRetry = contentUnavailable || retrying;
    const canOpenReader = !mapVisible && !showingRetry;
    const originalUrl = article.full_text_url ?? article.resolved_url ?? article.rss_url;
    const contentLoading = !mapVisible && article.content_status === "loading";
    const contentQueued = !mapVisible && (!article.content_status || article.content_status === "queued");
    const showImage = art && art !== "none";
    const summary = DEK_BUDGET[role] ? articleExcerpt(article, DEK_BUDGET[role]) : "";
    const className = cx(
      "news-feed-card",
      "editorial-story",
      `editorial-${role}`,
      (mapVisible || canOpenReader) && "map-interactive",
      axisPickPole && "axis-pick-target",
      showImage && "has-image",
      rowEnd && "row-end",
      canOpenReader && "can-open-reader",
      outsideFrame && "outside-frame",
      active && "active",
      (linked || hovered) && "map-related",
      hovered && "hovered",
      relationSegments.length && "has-map-relation",
      tracked && "on-track",
      connected && "map-connected",
      relationGroupStart && "relation-group-start",
      relationGroupEnd && "relation-group-end",
      compactOverlay && "!w-full !p-[.8rem]",
      axisPickPole && "[&_.feed-story-target]:cursor-crosshair hover:shadow-[inset_0_0_0_1px_var(--ink)]",
      outsideFrame && "opacity-25 grayscale-[.75] transition-[opacity,filter] duration-150 hover:opacity-[.42] focus-within:opacity-[.42] motion-reduce:transition-none",
    );

    return <article
      key={article.id}
      data-article-id={article.id}
      data-art={art ?? "none"}
      ref={elementRef}
      className={className}
      style={{
        // The row template's 12-column span, read by the wide edition's grid.
        // The narrow feed ignores it and stacks every story.
        "--story-span": span,
        ...(relationColor ? { "--relation-color": relationColor } : {}),
      }}
      aria-current={active ? "true" : undefined}
      onDoubleClick={() => onOpenArticle?.(article)}
      onMouseEnter={() => onHoverChange(article.id)}
      onMouseLeave={() => onHoverChange(null)}
    >
      {relationSegments.length ? <span
        className={`feed-relation-bar ${tracked ? "tracked" : "connected"}`}
        role="img"
        aria-label={tracked
          ? `Article is on ${relationSegments.length} ${relationSegments.length === 1 ? "route" : "routes"}`
          : "Article belongs to a connected station"}
      >{relationSegments.map((segment) => <i
        key={segment.id}
        aria-hidden="true"
        style={{ backgroundColor: segment.color }}
      />)}</span> : null}
      <span className={cx("feed-index", compactOverlay && "!hidden")}>{String(sourceIndex + 1).padStart(2, "0")}</span>
      {mapVisible || canOpenReader ? <button
        className="feed-story-target"
        type="button"
        aria-label={axisPickPole
          ? `Use ${article.title} as the ${axisPickPole === "upper" ? "top" : "bottom"} meaning pole`
          : mapVisible
            ? mapInteractionMode === "view"
            ? `Travel to ${article.title} and read`
            : mapInteractionMode === "preview-edit"
              ? `Select ${article.title} on the map and read`
              : `Select ${article.title} on the map`
            : `Read ${article.title}`}
        aria-pressed={mapVisible ? active : undefined}
        onFocus={() => onHoverChange(article.id)}
        onBlur={() => onHoverChange(null)}
        onClick={() => {
          if (mapVisible) {
            mapDebug("selection:feed-click", {
              articleId: article.id,
              title: article.title,
            });
            onOpenOnMap(article);
          } else {
            onOpenReader(article);
          }
        }}
      /> : null}
      <div className="feed-story feed-story-content">
        <div className={cx(
          "feed-story-body",
          compactOverlay && showImage && "!grid !grid-cols-[minmax(0,1fr)_4.5rem] !grid-rows-[auto_1fr] gap-x-3",
        )}>
          {showImage
            ? <ArticleImage
              src={article.image_url}
              width={article.image_width}
              height={article.image_height}
              priority={role === "lead"}
              compactOverlay={compactOverlay}
            />
            : null}
          <p className={cx("feed-meta", compactOverlay && "col-start-1")}><span>{article.publisher || "Source"}</span><time>{formatter.format(new Date(article.timestamp))}</time></p>
          <h3 className={compactOverlay ? "col-start-1" : undefined}>{originalUrl && showingRetry && !mapVisible
            ? <a
              className="feed-title-link"
              href={originalUrl}
              target="_blank"
              rel="noreferrer"
              onFocus={() => onHoverChange(article.id)}
              onBlur={() => onHoverChange(null)}
            >{article.title} <span aria-hidden="true">↗</span></a>
            : article.title}</h3>
          {showingRetry && !mapVisible ? <div className="relative z-[2] mt-3 flex items-center gap-2 text-xs text-muted pointer-events-auto">
            <span>Article could not be loaded.</span>
            <button
              className="inline-flex size-6 items-center justify-center border border-line bg-transparent text-ink transition-colors hover:bg-control focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-70"
              type="button"
              title={retrying ? "Retrying article" : "Retry loading this article"}
              aria-label={retrying ? `Retrying ${article.title}` : `Retry loading ${article.title}`}
              aria-busy={retrying}
              disabled={retrying}
              onClick={async (event) => {
                event.stopPropagation();
                setRetrying(true);
                try { await onRetryContent(article); } finally { setRetrying(false); }
              }}
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={cx("size-3.5", retrying && "animate-spin motion-reduce:animate-none")}><path d="M13 5.5A5.5 5.5 0 1 0 13.4 10M13 2.5v3h-3" /></svg>
              {retrying ? <span className="sr-only" role="status">Retrying article</span> : null}
            </button>
          </div> : null}
          {summary && !compactOverlay ? <p className="feed-copy">{summary}</p> : !compactOverlay && !retrying && (contentLoading || contentQueued) ? <div aria-label="Loading article text" className="mt-4 space-y-2 motion-safe:animate-pulse">
            <div className="h-2 w-full bg-control" /><div className="h-2 w-5/6 bg-control" /><div className="h-2 w-2/3 bg-control" />
          </div> : null}
        </div>
      </div>
    </article>;
}
