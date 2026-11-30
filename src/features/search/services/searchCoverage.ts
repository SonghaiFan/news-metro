import { readCachedSearch, writeCachedSearch } from "@/lib/articles/articleCache.js";
import { parseCoverageResult } from "./coverageResponse.ts";
import { requestCoverage, requestFullTextCoverage } from "./coverageService.ts";
import type { CoverageArticle, CoverageRequest, CoverageResult } from "@/features/search/types.ts";

export async function searchCoverage(
  request: CoverageRequest,
  onArticle: (article: CoverageArticle) => void,
): Promise<CoverageResult> {
  const cacheKey = `coverage:v7:${request.query}:${request.windowDays}:${request.maxArticles}:${request.fullTextOnly ? "full-text" : "previews"}`;
  try {
    const cached: unknown = readCachedSearch(cacheKey);
    if (cached) return parseCoverageResult(cached);
  } catch {
    // An inaccessible or outdated browser cache must not prevent a search.
  }
  const coverage = request.fullTextOnly
    ? await requestFullTextCoverage(request, onArticle)
    : await requestCoverage(request);
  try { writeCachedSearch(cacheKey, coverage); } catch { /* Persistence is optional. */ }
  return coverage;
}
