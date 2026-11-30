import { useEffect, useMemo, useRef, useState } from "react";
import { ArticleCard } from "@/client/features/read/ArticleCard";
import { createMagazineLayout } from "@/lib/read/editorialLayout";
import { createMapAwareFeedLayout } from "@/lib/read/readFeedLayout";

// Content streams in one article at a time. Re-packing the edition on every
// arrival makes rows jump under the reader, so the composition follows a
// throttled copy of the articles and settles at most once per interval.
const LAYOUT_SETTLE_MS = 1200;
const OPENING_PREFETCH_COUNT = 12;

function useSettledValue(value, delay) {
  const [settled, setSettled] = useState(value);
  const lastCommit = useRef(0);
  useEffect(() => {
    const elapsed = Date.now() - lastCommit.current;
    if (elapsed >= delay) {
      lastCommit.current = Date.now();
      setSettled(value);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      lastCommit.current = Date.now();
      setSettled(value);
    }, delay - elapsed);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

export function ArticleFeedView({
  articles,
  loading = false,
  searchError = null,
  onChangeKeywords,
  editionTitle,
  timeRange = null,
  selectedId,
  selectionRequestId = 0,
  linkedArticleIds = [],
  frameArticleIds = null,
  mapRelations = null,
  mapInteractionMode = "preview-edit",
  axisPickPole = null,
  hoveredId,
  loadVisibleContent,
  mapVisible,
  onArticleVisible,
  onHoverChange,
  onOpenReader,
  onOpenOnMap,
  onRetryContent,
  onCollapse,
}) {
  const storyRefs = useRef(new Map());
  const articleById = useMemo(
    () => new Map(articles.map((article) => [article.id, article])),
    [articles],
  );
  const settledArticles = useSettledValue(articles, LAYOUT_SETTLE_MS);
  const displayedArticles = useMemo(() => {
    const layout = createMagazineLayout(createMapAwareFeedLayout(settledArticles, mapRelations, {
      range: timeRange,
      primaryCoverage: !mapVisible,
    }), { elsewhere: !mapVisible });
    return layout.map((entry, index) => ({
      ...entry,
      relationGroupStart: Boolean(entry.relationGroup)
        && layout[index - 1]?.relationGroup !== entry.relationGroup,
      relationGroupEnd: Boolean(entry.relationGroup)
        && layout[index + 1]?.relationGroup !== entry.relationGroup,
    }));
  }, [settledArticles, mapRelations, mapVisible, timeRange]);
  // Beside the map the feed is a station index, so source-only stories keep
  // their place in the sequence. In the wide edition they leave the grid for
  // a compact list under the page.
  const gridStories = mapVisible
    ? displayedArticles
    : displayedArticles.filter(({ role }) => role !== "unavailable");
  const elsewhereStories = mapVisible
    ? []
    : displayedArticles.filter(({ role }) => role === "unavailable");
  const hasTrackedCoverage = Boolean(mapRelations)
    && Object.values(mapRelations.articles ?? {}).some((relation) => relation.tracked);

  const editionKey = useMemo(
    () => articles.map(({ id }) => id).sort().join("|"),
    [articles],
  );
  const openingRef = useRef([]);
  openingRef.current = displayedArticles
    .filter(({ role }) => role !== "unavailable")
    .slice(0, OPENING_PREFETCH_COUNT)
    .map(({ article }) => article);
  useEffect(() => {
    if (!loadVisibleContent) return;
    // The opening spread, feature row and first body rows decide the shape
    // of the page, so they load first regardless of what is on screen.
    openingRef.current.forEach((article) => onArticleVisible(article, { priority: true }));
  }, [editionKey, loadVisibleContent, onArticleVisible]);

  useEffect(() => {
    if (!loadVisibleContent || typeof IntersectionObserver !== "function") return undefined;
    const root = document.querySelector(".story-feed-region");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const article = articleById.get(entry.target.dataset.articleId);
        if (article) onArticleVisible(article);
        observer.unobserve(entry.target);
      });
    }, { root, threshold: 0.05 });
    storyRefs.current.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [articleById, loadVisibleContent, onArticleVisible]);

  useEffect(() => {
    if (!mapVisible || !selectedId) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const story = storyRefs.current.get(selectedId);
      const feed = story?.closest(".story-feed-region");
      if (!story || !feed) return;
      const feedBounds = feed.getBoundingClientRect();
      const storyBounds = story.getBoundingClientRect();
      const top = feed.scrollTop
        + storyBounds.top
        - feedBounds.top
        - (feed.clientHeight - storyBounds.height) / 2;
      feed.scrollTop = Math.max(0, top);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [mapVisible, selectedId, selectionRequestId]);

  const renderStory = entry => <ArticleCard key={entry.article.id} {...entry}
    selectedId={selectedId} linkedArticleIds={linkedArticleIds} hoveredId={hoveredId}
    frameArticleIds={frameArticleIds} mapRelations={mapRelations}
    mapVisible={mapVisible} axisPickPole={axisPickPole} mapInteractionMode={mapInteractionMode}
    onHoverChange={onHoverChange} onOpenOnMap={onOpenOnMap} onOpenReader={onOpenReader}
    onRetryContent={onRetryContent}
    elementRef={element => {
      if (element) storyRefs.current.set(entry.article.id, element);
      else storyRefs.current.delete(entry.article.id);
    }} />;

  return <section className="news-feed-view frank-article-feed" aria-label="Source articles">
    <div className="news-feed-layout">
      <div className="feed-sidebar-top">
        <header className="news-feed-header">
          <div>
            <p className="eyebrow">Coverage</p>
            <h2>{editionTitle}</h2>
            <p>{mapVisible
              ? "Open an article without leaving the frame."
              : hasTrackedCoverage
                ? "Route articles first; the rest follow by date."
                : "Articles arranged by date and topic."}</p>
          </div>
        </header>
        {/* The header step already reports how many stories this edition
            holds, and it is on screen at the same time as this masthead, so
            the count is not printed twice. */}
        {onCollapse ? <div className="feed-header-actions">
          <button className="feed-collapse-action" type="button" onClick={onCollapse}>Close list <span aria-hidden="true">↓</span></button>
        </div> : null}
      </div>
      <div className="news-feed-content">
        <header className="feed-stream-header">
          <p>Articles</p>
          {!mapVisible ? <span>{hasTrackedCoverage ? "Routes first" : "Newest first"}</span> : null}
        </header>
        {searchError ? <div role="alert" className="border-b border-line py-8">
          <p className="mb-4 text-sm text-muted">{searchError.message}</p>
          <button type="button" onClick={onChangeKeywords} className="border-0 bg-control px-4 py-2 text-sm font-semibold text-ink">Change keywords</button>
        </div> : null}
        <div className="news-feed-list editorial-grid">
          {loading && !articles.length ? [8, 4, 6, 6, 4, 4, 4].map((span, index) =>
            <article key={index} data-article-skeleton className="editorial-story editorial-column min-h-64" style={{ "--story-span": span }} aria-hidden="true">
              <div className="motion-safe:animate-pulse">
                <div className="mb-5 aspect-video bg-control" />
                <div className="mb-4 h-2 w-1/3 bg-control" />
                <div className="mb-2 h-5 w-full bg-control" />
                <div className="mb-5 h-5 w-3/4 bg-control" />
                <div className="mb-2 h-2 w-full bg-control" />
                <div className="h-2 w-2/3 bg-control" />
              </div>
            </article>) : gridStories.map(renderStory)}
        </div>
        {elsewhereStories.length ? <section
          className="feed-elsewhere"
          aria-label="Coverage that opens at the source"
        >
          <header className="feed-elsewhere-header">
            <p>Also reported by</p>
            <span>{elsewhereStories.length === 1
              ? "1 article opens at the source"
              : `${elsewhereStories.length} articles open at the source`}</span>
          </header>
          <div className="feed-elsewhere-list">
            {elsewhereStories.map(renderStory)}
          </div>
        </section> : null}
      </div>
    </div>
  </section>;
}
