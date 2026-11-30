export function segmentStrengthKey(segment) {
  if (!Number.isFinite(segment?.weight)) return "strength:default";
  return `strength:${Math.round(segment.weight * 1_000_000) / 1_000_000}`;
}

export function trackStrengthRuns(track) {
  return (track?.segments ?? []).reduce((runs, segment) => {
    const key = segmentStrengthKey(segment);
    const current = runs.at(-1);
    if (!current || current.key !== key) {
      runs.push({ key, segments: [segment] });
    } else {
      current.segments.push(segment);
    }
    return runs;
  }, []);
}

export function strengthRunForSegment(track, segment) {
  return trackStrengthRuns(track)
    .find((run) => run.segments.includes(segment))
    ?.segments ?? [segment];
}
