// Match a compact magazine column without reserving any document/canvas space.
export const INSPECTOR_MIN_WIDTH = 264;
export const INSPECTOR_MAX_WIDTH = 320;
export const INSPECTOR_GAP = 16;
export function inspectorLayout(width) {
  const gutter = Math.min(56, Math.max(16, width * 0.035));
  const panelWidth = Math.max(INSPECTOR_MIN_WIDTH,
    Math.min(INSPECTOR_MAX_WIDTH, (width - gutter * 2) / 4));
  const sheet = width < INSPECTOR_MIN_WIDTH * 2 + INSPECTOR_GAP * 3;
  return { panelWidth, gutter, sheet };
}
