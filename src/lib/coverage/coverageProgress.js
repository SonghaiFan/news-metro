// How much of the edition's reporting has actually been fetched.
//
// The Read step is only done when every story has either loaded or been
// ruled out, so the later steps are gated on this count rather than on the
// coverage list merely existing.
//
// Goal-gradient effect: while the fetch runs, the count of stories still to
// load is shown as a shrinking number and a filling bar, so the wait reads
// as approaching a finish line rather than as an indefinite spinner.

const SETTLED_STATUSES = new Set(["ok", "unavailable", "irrelevant"]);

function hasSource(article) {
  return Boolean(article?.rss_url || article?.resolved_url || article?.full_text_url);
}

export function isStorySettled(article) {
  return SETTLED_STATUSES.has(article?.content_status) || !hasSource(article);
}

export function coverageProgress(articles, { expectedTotal = 0, isSearching = false } = {}) {
  const list = Array.isArray(articles) ? articles : [];
  const total = Math.max(list.length, expectedTotal);
  const settled = list.filter(isStorySettled).length;
  const failed = list.filter((article) => article?.content_status === "unavailable").length;
  return {
    total,
    settled,
    failed,
    remaining: total - settled,
    ready: !isSearching && total > 0 && settled === total,
    fraction: total ? settled / total : 0,
  };
}

export function coverageProgressLabel(progress) {
  if (!progress.total) return "No articles yet";
  const count = `${progress.settled} / ${progress.total}`;
  if (progress.ready) return progress.failed
    ? `${count} articles · ${progress.failed} ${progress.failed === 1 ? "needs" : "need"} retry`
    : `${count} articles loaded`;
  return `Loading ${count} articles`;
}

export function coverageGateReason(progress) {
  if (!progress.total) return "Load coverage first.";
  if (progress.ready) return null;
  return `${progress.remaining} ${progress.remaining === 1 ? "article" : "articles"} still loading. The map opens when every article is in.`;
}
