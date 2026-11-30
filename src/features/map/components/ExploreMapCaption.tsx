interface ExploreMapCaptionProps {
  layout: {
    label: { left: number; top: number };
    summaryLines: Array<{ left: number; text: string; top: number }>;
    titleLines: Array<{ left: number; text: string; top: number }>;
  } | null;
  summary?: string | null;
  title?: string | null;
}

/** Editorial context shown inside the final Explore paper. */
export function ExploreMapCaption({
  layout,
  summary,
  title,
}: ExploreMapCaptionProps) {
  if ((!title && !summary) || !layout) return null;

  return (
    <header className="explore-map-caption">
      <span className="explore-map-caption-kicker" style={layout.label}>Narrative map</span>
      {layout.titleLines.map((line, index) => <strong
        className="explore-map-caption-title"
        key={`${line.top}-${index}`}
        style={{ left: line.left, top: line.top }}
      >{line.text}</strong>)}
      {layout.summaryLines.map((line, index) => <span
        className="explore-map-caption-summary"
        key={`${line.top}-${index}`}
        style={{ left: line.left, top: line.top }}
      >{line.text}</span>)}
    </header>
  );
}
