import { StationAnnotationCard } from "@/features/map/components/StationAnnotationCard";

// A map hover is transient context, so it follows the node instead of
// changing the persistent Read surface. It uses the same editorial card
// contract as the Paper.js station annotation.
export function NodeArticleHoverCard({ article, anchor }) {
  if (!article || !anchor) return null;
  return <aside
    className="node-article-hover-card pointer-events-none absolute z-[14] motion-safe:animate-[node-article-hover-in_120ms_cubic-bezier(.16,1,.3,1)_both]"
    style={{ left: anchor.x, top: anchor.y }}
    aria-live="polite"
    aria-label="Article under pointer"
  >
    <StationAnnotationCard article={article} />
  </aside>;
}
