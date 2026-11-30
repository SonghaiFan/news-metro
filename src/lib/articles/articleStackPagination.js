export function createArticleStackPages(total, currentIndex) {
  if (!Number.isInteger(total) || total <= 0) return [];
  const current = Math.min(Math.max(currentIndex, 0), total - 1);
  if (total <= 3) return Array.from({ length: total }, (_, index) => index);
  const start = current <= 1 ? 0 : current >= total - 2 ? total - 3 : current - 1;
  return [
    ...(start > 0 ? [`ellipsis-start-${start}`] : []),
    start,
    start + 1,
    start + 2,
    ...(start + 2 < total - 1 ? [`ellipsis-${start + 2}-end`] : []),
  ];
}
