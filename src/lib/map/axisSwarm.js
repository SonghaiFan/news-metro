import {
  forceCollide,
  forceSimulation,
  forceX,
  forceY,
} from "d3";

const SIMULATION_TICKS = 48;

export function beeswarmLayout(values, orientation = "x", minimumDistance = 4.5) {
  const radius = minimumDistance / 2;
  const nodes = values
    .map((position, sourceIndex) => ({
      sourceIndex,
      position,
      x: orientation === "x" ? position : -radius,
      y: orientation === "y" ? position : -radius,
    }))
    .filter(({ position }) => Number.isFinite(position))
    .sort((first, second) => first.position - second.position);
  if (!nodes.length) return [];

  const simulation = forceSimulation(nodes)
    .force(
      "primary",
      orientation === "x"
        ? forceX(({ position }) => position).strength(1)
        : forceY(({ position }) => position).strength(1),
    )
    .force(
      "secondary",
      orientation === "x"
        ? forceY(-radius).strength(0.08)
        : forceX(-radius).strength(0.08),
    )
    .force("collide", forceCollide(radius).strength(1).iterations(2))
    .stop();

  for (let tick = 0; tick < SIMULATION_TICKS; tick += 1) {
    simulation.tick();
    nodes.forEach((node) => {
      if (orientation === "x") {
        node.y = Math.min(-radius, node.y);
        if (node.vy > 0) node.vy = 0;
      } else {
        node.x = Math.min(-radius, node.x);
        if (node.vx > 0) node.vx = 0;
      }
    });
  }

  return nodes;
}
