import {
  layoutNextLine,
  prepareWithSegments,
  type LayoutCursor,
  type PreparedTextWithSegments,
} from "@chenglou/pretext";

interface Rectangle { bottom: number; left: number; right: number; top: number }
interface CaptionLine { left: number; text: string; top: number }
interface ExploreCaptionLayout {
  label: { left: number; top: number };
  summaryLines: CaptionLine[];
  titleLines: CaptionLine[];
}

const CAPTION_LEFT = 24;
const CAPTION_TOP = 22;
const CAPTION_WIDTH_RATIO = 0.44;
const CAPTION_MAX_WIDTH = 304;
const preparedTextCache = new Map<string, PreparedTextWithSegments>();

function cachedPreparedText(text: string, font: string): PreparedTextWithSegments {
  const key = `${font}\u0000${text}`;
  const cached = preparedTextCache.get(key);
  if (cached) return cached;
  const prepared = prepareWithSegments(text, font);
  const oldestKey = preparedTextCache.keys().next().value;
  if (preparedTextCache.size >= 256 && oldestKey) preparedTextCache.delete(oldestKey);
  preparedTextCache.set(key, prepared);
  return prepared;
}

function intervalsForLine(
  cardWidth: number,
  maximumWidth: number,
  obstacles: Rectangle[],
  top: number,
  lineHeight: number,
): Array<{ left: number; right: number }> {
  const right = Math.min(cardWidth - CAPTION_LEFT, CAPTION_LEFT + maximumWidth);
  return obstacles
    .filter((obstacle) => obstacle.bottom > top && obstacle.top < top + lineHeight)
    .reduce<Array<{ left: number; right: number }>>((intervals, obstacle) => intervals.flatMap((interval) => {
      if (obstacle.right <= interval.left || obstacle.left >= interval.right) return [interval];
      return [
        ...(obstacle.left > interval.left ? [{ left: interval.left, right: obstacle.left }] : []),
        ...(obstacle.right < interval.right ? [{ left: obstacle.right, right: interval.right }] : []),
      ];
    }), [{ left: CAPTION_LEFT, right }])
    .filter((interval) => interval.right - interval.left >= 84)
    .sort((first, second) => (second.right - second.left) - (first.right - first.left) || first.left - second.left);
}

function layoutLines({
  cardHeight,
  cardWidth,
  font,
  lineHeight,
  maximumLines,
  maximumWidth,
  obstacles,
  startTop,
  text,
}: {
  cardHeight: number;
  cardWidth: number;
  font: string;
  lineHeight: number;
  maximumLines: number;
  maximumWidth: number;
  obstacles: Rectangle[];
  startTop: number;
  text?: string | null;
}): CaptionLine[] {
  if (!text?.trim()) return [];
  const prepared = cachedPreparedText(text.trim(), font);
  const lines: CaptionLine[] = [];
  let cursor: LayoutCursor = { segmentIndex: 0, graphemeIndex: 0 };
  let top = startTop;
  while (lines.length < maximumLines && top + lineHeight < cardHeight - CAPTION_LEFT) {
    const interval = intervalsForLine(cardWidth, maximumWidth, obstacles, top, lineHeight)[0];
    if (!interval) {
      top += lineHeight;
      continue;
    }
    const line = layoutNextLine(prepared, cursor, interval.right - interval.left);
    if (!line) break;
    lines.push({ left: interval.left, text: line.text, top });
    cursor = line.end;
    top += lineHeight;
  }
  return lines;
}

export function layoutExploreCaption({
  card,
  obstacles,
  summary,
  title,
}: {
  card: Rectangle;
  obstacles: Rectangle[];
  summary?: string | null;
  title?: string | null;
}): ExploreCaptionLayout {
  const cardWidth = card.right - card.left;
  const cardHeight = card.bottom - card.top;
  const maximumWidth = Math.min(CAPTION_MAX_WIDTH, cardWidth * CAPTION_WIDTH_RATIO);
  const relativeObstacles = obstacles.map((obstacle) => ({
    left: obstacle.left - card.left,
    right: obstacle.right - card.left,
    top: obstacle.top - card.top,
    bottom: obstacle.bottom - card.top,
  }));
  const titleLines = layoutLines({
    cardHeight,
    cardWidth,
    font: "600 20px Georgia",
    lineHeight: 22,
    maximumLines: 2,
    maximumWidth,
    obstacles: relativeObstacles,
    startTop: CAPTION_TOP + 17,
    text: title,
  });
  const summaryStart = (titleLines.at(-1)?.top ?? CAPTION_TOP) + 30;
  const summaryLines = layoutLines({
    cardHeight,
    cardWidth,
    font: "400 12px Arial",
    lineHeight: 17,
    maximumLines: 5,
    maximumWidth,
    obstacles: relativeObstacles,
    startTop: summaryStart,
    text: summary,
  });
  return {
    label: { left: CAPTION_LEFT, top: CAPTION_TOP },
    summaryLines,
    titleLines,
  };
}
