"use client";

import { useCallback, useState, type Dispatch, type RefObject, type SetStateAction } from "react";

interface HoverFocus {
  articleId?: string;
  anchor?: { clientX: number; clientY: number };
}
interface HoverPreview {
  articleId: string;
  anchor: { x: number; y: number; width: number };
}
interface MapHover {
  mapHoveredArticleIds: string[];
  setMapHoveredArticleIds: Dispatch<SetStateAction<string[]>>;
  nodeHoverPreview: HoverPreview | null;
  setNodeHoverPreview: Dispatch<SetStateAction<HoverPreview | null>>;
  handleMapHoverArticles: (articleIds?: string[], focus?: HoverFocus | null) => void;
}

function hasSameArticleIds(currentIds: string[], nextIds: string[]): boolean {
  return currentIds.length === nextIds.length
    && currentIds.every((articleId, index) => articleId === nextIds[index]);
}

export function useMapHover(workspaceRef: RefObject<HTMLElement | null>): MapHover {
  const [mapHoveredArticleIds, setMapHoveredArticleIds] = useState<string[]>([]);
  const [nodeHoverPreview, setNodeHoverPreview] = useState<HoverPreview | null>(null);
  const handleMapHoverArticles = useCallback((articleIds: string[] = [], focus: HoverFocus | null = null): void => {
    setMapHoveredArticleIds((currentIds) => hasSameArticleIds(currentIds, articleIds)
      ? currentIds
      : [...articleIds]);
    const workspace = workspaceRef.current;
    const pointer = focus?.anchor;
    if (!workspace || !articleIds.length || !pointer) { setNodeHoverPreview(null); return; }
    const articleId = focus?.articleId && articleIds.includes(focus.articleId) ? focus.articleId : articleIds[0];
    const bounds = workspace.getBoundingClientRect();
    const width = Math.min(288, Math.max(220, bounds.width - 24));
    const x = pointer.clientX - bounds.left;
    const y = pointer.clientY - bounds.top;
    const preferredX = x + 16 + width <= bounds.width - 12 ? x + 16 : x - width - 16;
    setNodeHoverPreview({ articleId, anchor: {
      x: Math.max(12, Math.min(preferredX, bounds.width - width - 12)),
      y: Math.max(68, Math.min(y - 54, bounds.height - 148)), width,
    } });
  }, [workspaceRef]);
  return { mapHoveredArticleIds, setMapHoveredArticleIds, nodeHoverPreview, setNodeHoverPreview, handleMapHoverArticles };
}
