import type { Article } from "@/domain/articles.ts";
import { createPriorityTaskQueue } from "@/lib/async/priorityTaskQueue.ts";
import { readArticleCache, requestArticleContent, writeArticleCache } from "./articleContent.ts";

export type HydrationEvent =
  | { kind: "status"; article: Article; status: "queued" | "loading" }
  | { kind: "resolved" | "cached"; article: Article }
  | { kind: "failed"; article: Article; message: string };
export interface HydrationOptions { priority?: boolean; retry?: boolean }
export interface ArticleHydrator {
  hydrate: (article: Article, options?: HydrationOptions) => Promise<Article | null>;
  reset: () => void;
}
interface HydratorDependencies {
  request: (article: Article) => Promise<Article>;
  readCache: (article: Article) => Article;
  writeCache: (article: Article) => void;
  concurrency: number;
}

/** Deduplicates requests and discards results from a previous coverage edition. */
export function createArticleHydrator(
  publish: (event: HydrationEvent) => void,
  overrides: Partial<HydratorDependencies> = {},
): ArticleHydrator {
  const dependencies = { request: requestArticleContent, readCache: readArticleCache,
    writeCache: writeArticleCache, concurrency: 4, ...overrides };
  let generation = 0;
  let queue = createPriorityTaskQueue<Article | null>(dependencies.concurrency);
  const pending = new Map<string, Promise<Article | null>>();

  function hydrate(candidate: Article, { priority: isPriority = false, retry: isRetry = false }: HydrationOptions = {}): Promise<Article | null> {
    if (candidate.content_status === "ok" && candidate.content_md) return Promise.resolve(candidate);
    if (!candidate.rss_url && !candidate.resolved_url && !candidate.full_text_url) return Promise.resolve(null);
    const existing = pending.get(candidate.id);
    if (existing) {
      if (isPriority) queue.promote(candidate.id);
      return existing;
    }
    let cached = candidate;
    try { cached = dependencies.readCache(candidate); } catch { /* Cache access is optional. */ }
    if (["ok", "irrelevant"].includes(cached.content_status ?? "")) {
      publish({ kind: "cached", article: cached });
      return Promise.resolve(cached);
    }
    if (candidate.content_status === "unavailable" && !isRetry) return Promise.resolve(candidate);
    const requestGeneration = generation;
    publish({ kind: "status", article: candidate, status: "queued" });
    const promise = queue.run(candidate.id, async () => {
      if (requestGeneration !== generation) return null;
      publish({ kind: "status", article: candidate, status: "loading" });
      try {
        const article = await dependencies.request(candidate);
        if (requestGeneration !== generation) return null;
        try { dependencies.writeCache(article); } catch { /* Keep successful content even if persistence fails. */ }
        publish({ kind: "resolved", article });
        return article;
      } catch (reason) {
        if (requestGeneration !== generation) return null;
        publish({ kind: "failed", article: candidate,
          message: reason instanceof Error ? reason.message : "Could not load this article." });
        return null;
      } finally {
        if (requestGeneration === generation) pending.delete(candidate.id);
      }
    }, isPriority);
    pending.set(candidate.id, promise);
    return promise;
  }

  return {
    hydrate,
    reset: () => {
      generation += 1;
      queue.clear();
      queue = createPriorityTaskQueue<Article | null>(dependencies.concurrency);
      pending.clear();
    },
  };
}
