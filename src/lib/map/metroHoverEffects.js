import paper from "paper";

let animationFrame = null;
let halos = [];
const styledItems = new Set();

function restoreItem(item) {
  if (!item?.data?.hoverBase) return;
  const { fillColor, opacity, strokeColor, strokeWidth } = item.data.hoverBase;
  if (opacity !== undefined) item.opacity = opacity;
  if (Number.isFinite(strokeWidth)) item.strokeWidth = strokeWidth;
  if (strokeColor !== undefined) item.strokeColor = strokeColor?.clone?.() ?? strokeColor;
  if (fillColor !== undefined) item.fillColor = fillColor?.clone?.() ?? fillColor;
  delete item.data.hoverBase;
}

function rememberItem(item) {
  if (!item) return;
  item.data ||= {};
  item.data.hoverBase ??= {
    fillColor: item.fillColor?.clone?.() ?? item.fillColor,
    strokeColor: item.strokeColor?.clone?.() ?? item.strokeColor,
    strokeWidth: Number.isFinite(item.strokeWidth) ? item.strokeWidth : null,
  };
  styledItems.add(item);
}

function recededColor(color) {
  if (!color) return color;
  const source = color.clone?.() ?? new paper.Color(color);
  const background = new paper.Color("#f9f9f9");
  const amount = 0.68;
  return new paper.Color(
    source.red + (background.red - source.red) * amount,
    source.green + (background.green - source.green) * amount,
    source.blue + (background.blue - source.blue) * amount,
    source.alpha,
  );
}

export function recedePaperItem(item) {
  if (!item) return;
  const targets = item.children?.length ? item.children : [item];
  targets.forEach((target) => {
    if (target.children?.length) {
      recedePaperItem(target);
      return;
    }
    rememberItem(target);
    if (target.strokeColor) target.strokeColor = recededColor(target.strokeColor);
    if (target.fillColor) target.fillColor = recededColor(target.fillColor);
  });
}

function clearHalos() {
  if (animationFrame !== null) {
    cancelAnimationFrame(animationFrame);
    animationFrame = null;
  }
  halos.forEach((halo) => halo.remove());
  halos = [];
}

function startHalos(items, { enforceVisualLayerOrder, bringForeground } = {}, haloStrokeWidth) {
  halos = items
    .filter((item) => item && Number.isFinite(item.strokeWidth))
    .map((item) => {
      const halo = item.clone({ insert: true });
      halo.data = { mapHoverHalo: true };
      halo.fillColor = null;
      halo.strokeColor = item.strokeColor?.clone?.() ?? new paper.Color(item.strokeColor ?? "#111310");
      halo.strokeWidth = item.strokeWidth + haloStrokeWidth;
      halo.strokeCap = "round";
      halo.strokeJoin = "round";
      halo.opacity = 0;
      halo.insertBelow(item);
      return halo;
    })
    .filter(Boolean);
  if (!halos.length) return;

  enforceVisualLayerOrder?.();
  bringForeground?.();
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    halos.forEach((halo) => { halo.opacity = 0.24; });
    paper.view.update();
    return;
  }
  const animate = (timestamp) => {
    const pulse = (Math.sin(timestamp / 430) + 1) / 2;
    halos.forEach((halo) => { halo.opacity = 0.12 + pulse * 0.28; });
    paper.view.update();
    animationFrame = requestAnimationFrame(animate);
  };
  animationFrame = requestAnimationFrame(animate);
}

export function clearMetroMapHover() {
  clearHalos();
  styledItems.forEach(restoreItem);
  styledItems.clear();
  paper.view?.update();
}

export function highlightPaperItems({
  focusItems = [],
  recedeItems = [],
  haloStrokeWidth = 4,
  enforceVisualLayerOrder = null,
  bringForeground = null,
} = {}) {
  clearMetroMapHover();
  recedeItems.forEach(recedePaperItem);
  startHalos(
    [...new Set(focusItems.filter(Boolean))],
    { enforceVisualLayerOrder, bringForeground },
    haloStrokeWidth,
  );
}
