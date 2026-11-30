import paper from "paper";
import { MINOR_RADIUS } from "@/lib/map/displayResolution";
import { limitMajorStationLabel } from "@/lib/map/labelText";

function keepLabelInsideViewport(label) {
  const labelLeft = paper.view.projectToView(label.bounds.topLeft).x;
  const labelRight = paper.view.projectToView(label.bounds.bottomRight).x;
  const edgeShift = labelLeft < 6
    ? 6 - labelLeft
    : labelRight > paper.view.viewSize.width - 6
      ? paper.view.viewSize.width - 6 - labelRight
      : 0;
  if (edgeShift) label.position.x += edgeShift / paper.view.zoom;
}

/** Draws station circles, labels, and parent counts into the active Paper layer. */
export function drawScatterStations({
  draftStationIdsRef,
  eligibleStationIds,
  geometryZoom,
  labels,
  latestArticleByIdRef,
  resolutionZoom,
  selectedRef,
  selectedStationRef,
  stationFillColor,
  stationStrokeColor,
  stations,
}) {
  const stationVisuals = new Map();
  const parentCounts = [];
  stations.forEach(({ id, members, center }) => {
    const isParent = members.length > 1;
    const selectedByArticle = members.some(({ article }) => article.id === selectedRef.current);
    const selected = selectedByArticle
      || selectedStationRef.current === id
      || draftStationIdsRef.current.has(id);
    const isEligible = !eligibleStationIds || eligibleStationIds.includes(id);
    const hitData = { stationId: id, members, center };
    const circle = new paper.Path.Circle({
      center,
      radius: MINOR_RADIUS / geometryZoom(),
      fillColor: stationFillColor(members),
      strokeColor: stationStrokeColor(members),
      strokeWidth: (selected ? 3.4 : 2) / geometryZoom(),
    });
    if (!isEligible) circle.opacity = 0.2;
    circle.data = hitData;
    const visual = {
      circle,
      count: null,
      label: null,
      center,
      members,
      selectedByArticle,
    };
    stationVisuals.set(id, visual);
    if (isParent) parentCounts.push({ members, center, hitData });
    if (isParent || (!selected && (!labels || resolutionZoom < 1.15))) return;
    const article = latestArticleByIdRef.current.get(members[0].article.id) ?? members[0].article;
    const label = new paper.PointText({
      point: center.add([0, -(MINOR_RADIUS + 7) / geometryZoom()]),
      content: limitMajorStationLabel(article.title),
      justification: "center",
      fillColor: "#30303a",
      fontFamily: "Arial",
      fontSize: 11 / geometryZoom(),
    });
    keepLabelInsideViewport(label);
    if (!isEligible) label.opacity = 0.2;
    label.data = { ...hitData, performanceLabel: true };
    visual.label = label;
  });

  parentCounts.forEach(({ members, center, hitData }) => {
    const count = new paper.PointText({
      point: center.add([0, 3 / geometryZoom()]),
      content: String(members.length),
      justification: "center",
      fillColor: "#30303a",
      fontFamily: "Arial",
      fontWeight: "bold",
      fontSize: 9 / geometryZoom(),
    });
    if (eligibleStationIds && !eligibleStationIds.includes(hitData.stationId)) count.opacity = 0.2;
    count.data = hitData;
    stationVisuals.get(hitData.stationId).count = count;
  });
  return stationVisuals;
}
