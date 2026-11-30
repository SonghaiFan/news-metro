export function MapAxisDistribution({ axis, axisLabels, verticalTime }) {
  const isHorizontal = axis.name === "x";
  const ariaLabel = isHorizontal
    ? verticalTime ? "Semantic position axis" : "Publication time axis"
    : verticalTime ? "Publication time axis" : axisLabels.length
      ? `Semantic position axis: ${axisLabels.map(({ label }) => label).join(", ")}`
      : "Semantic distribution";
  const title = isHorizontal
    ? verticalTime ? "Semantic position distribution" : "Publication time distribution"
    : verticalTime ? "Publication time distribution" : "Semantic position distribution";
  const content = <svg ref={axis.ref} className={`d3-axis-distribution d3-axis-${axis.name}`} preserveAspectRatio="none"><title>{title}</title></svg>;
  return isHorizontal ? <footer className="outside-x-axis" aria-label={ariaLabel}>{content}</footer>
    : <aside className="outside-y-axis" aria-label={ariaLabel}>{content}</aside>;
}
