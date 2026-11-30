export function clusterByDisplayCollision(nodes, projectToView, radius) {
  const parent = nodes.map((_, index) => index);
  const find = (index) => { while (parent[index] !== index) { parent[index] = parent[parent[index]]; index = parent[index]; } return index; };
  const join = (left, right) => { const a = find(left); const b = find(right); if (a !== b) parent[b] = a; };
  const screen = nodes.map((node) => projectToView(node.point));
  for (let left = 0; left < nodes.length; left += 1) for (let right = left + 1; right < nodes.length; right += 1) {
    const distance = typeof screen[left].getDistance === "function"
      ? screen[left].getDistance(screen[right])
      : Math.hypot(screen[left].x - screen[right].x, screen[left].y - screen[right].y);
    if (distance <= radius * 2) join(left, right);
  }
  const groups = new Map();
  nodes.forEach((node, index) => { const root = find(index); groups.set(root, [...(groups.get(root) ?? []), node]); });
  return [...groups.values()];
}

export function findDisplayConnectors(stations, projectToView, radius) {
  const minimum = radius * 2;
  const preferred = radius * 3;
  const connectors = [];
  for (let left = 0; left < stations.length; left += 1) for (let right = left + 1; right < stations.length; right += 1) {
    const first = projectToView(stations[left].center);
    const second = projectToView(stations[right].center);
    const distance = typeof first.getDistance === "function"
      ? first.getDistance(second)
      : Math.hypot(first.x - second.x, first.y - second.y);
    if (distance > minimum && distance <= preferred) connectors.push([stations[left], stations[right]]);
  }
  return connectors;
}

export function connectorsAtZoom(stations, zoom, radius) {
  return findDisplayConnectors(
    stations,
    (point) => ({ x: point.x * zoom, y: point.y * zoom }),
    radius,
  );
}
