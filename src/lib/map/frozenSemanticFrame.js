function pointAtY(point, y) {
  const next = point.clone?.() ?? { ...point };
  next.y = y;
  return next;
}

export function reprojectFrozenMapSemantics(map, nodes) {
  const nodeByArticleId = new Map(nodes.map((node) => [node.article.id, node]));
  const deltaYByStationId = new Map();
  let changed = false;

  (map?.stations?.() ?? []).forEach((station) => {
    const articleIds = station.articleIds?.length
      ? station.articleIds
      : station.articleId
        ? [station.articleId]
        : [];
    const members = articleIds
      .map((articleId) => nodeByArticleId.get(articleId))
      .filter(Boolean);
    if (!members.length) return;

    const targetY = members.reduce((sum, member) => sum + member.point.y, 0)
      / members.length;
    const semanticY = members.reduce((sum, member) => sum + member.semanticY, 0)
      / members.length;
    const deltaY = targetY - station.position.y;
    if (!deltaYByStationId.has(station.id)) {
      deltaYByStationId.set(station.id, deltaY);
    }
    if (Math.abs(deltaY) > 0.001) changed = true;
    station.position = pointAtY(station.position, targetY);
    station.lockedPositionY = targetY;
    station.semanticY = semanticY;
  });

  if (!changed) return false;
  (map?.segments?.() ?? []).forEach((segment) => {
    if (!segment.controlPoint) return;
    const firstDelta = deltaYByStationId.get(segment.stationA?.id) ?? 0;
    const secondDelta = deltaYByStationId.get(segment.stationB?.id) ?? 0;
    segment.controlPoint = pointAtY(
      segment.controlPoint,
      segment.controlPoint.y + (firstDelta + secondDelta) / 2,
    );
  });
  return true;
}
