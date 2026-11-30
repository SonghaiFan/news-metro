"use client";

import { useMetroMapPreview } from "@/features/map/hooks/useMetroMapPreview";
import type { Article } from "@/domain/articles";
import type { MapPreviewDocument } from "@/features/map/types/mapPreview";

interface MapSchemaPreviewProps {
  articles: Article[];
  document?: MapPreviewDocument | null;
  name: string;
}

/** The real MetroFlow canvas in a non-interactive thumbnail state. */
export function MapSchemaPreview({ articles, document, name }: MapSchemaPreviewProps) {
  const { canvasRef, hasError, isReady } = useMetroMapPreview({ articles, document });
  return <figure className="relative m-0 grid size-24 shrink-0 place-items-center overflow-hidden border border-line bg-white">
    <canvas
      ref={canvasRef}
      width={192}
      height={192}
      role="img"
      className={`size-full transition-opacity ${isReady ? "opacity-100" : "opacity-0"}`}
      aria-label={`Metro map preview of ${name}`}
    />
    {hasError ? <span className="absolute text-[10px] text-muted">Preview unavailable</span> : null}
  </figure>;
}
