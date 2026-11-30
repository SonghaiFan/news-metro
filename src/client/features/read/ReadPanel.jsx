import { ArticleFeedView } from "@/client/features/read/ArticleFeedView";
import { StageWorkflowPanel } from "@/client/shared/StageWorkflowPanel";


// Read is one full-page editorial sheet. Stage navigation mounts and unmounts
// it with a horizontal move; it never collapses into map-side chrome.

export function ReadPanel({ feedProps }) {
  return <StageWorkflowPanel
    stage="read"
    position="left"
    variant="feed"
    className="story-feed-region !inset-0 !h-full !w-full overflow-hidden border-0 bg-panel px-[var(--edition-gutter)] py-6 shadow-none [&_.frank-article-feed]:p-0"
    bare
  >
    <div className="relative h-full min-h-0">
      <div className="story-feed-motion-surface h-full min-h-full w-full overflow-auto bg-paper [container-name:story-feed] [container-type:inline-size]">
        <ArticleFeedView {...feedProps} />
      </div>
    </div>
  </StageWorkflowPanel>;
}
