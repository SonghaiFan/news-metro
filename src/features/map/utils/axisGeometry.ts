export const X_DISTRIBUTION_THICKNESS = 14;
export const Y_DISTRIBUTION_THICKNESS = 22;
export const X_WORLD_START = 120;
export const X_WORLD_SPAN = 1520;
export const Y_WORLD_START = 130;
export const Y_WORLD_SPAN = 640;
export const axisDate = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short" });

export function compactAxisLabel(value: string | undefined, limit = 18): string {
  const label = value ?? "";
  return label.length > limit ? `${label.slice(0, limit - 1)}…` : label;
}
