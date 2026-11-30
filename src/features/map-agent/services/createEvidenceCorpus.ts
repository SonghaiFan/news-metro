import type { Article } from "@/domain/articles.ts";
import type {
  EvidenceCuration,
  HiddenArticle,
  HideArticleRequest,
  MapAgentContext,
} from "@/features/map-agent/types.ts";

export const MAX_FOLLOW_UP_SEARCHES = 3;
export const MAX_ARTICLES_PER_SEARCH = 8;
const MAX_CORPUS_ARTICLES = 80;
const MINIMUM_VISIBLE_ARTICLES = 2;
const THIN_TEXT_CHARACTERS = 600;
const DUPLICATE_TEXT_SIMILARITY = 0.4;
const ON_TOPIC_TITLE_SHARE = 0.6;
const DUPLICATE_TITLE_SIMILARITY = 0.6;

interface EvidenceCorpusOptions {
  /** The reader's search; an article titled with it cannot be off topic. */
  query?: string;
  articles: readonly Article[];
  /** Articles the reader restored; the agent may not hide them again. */
  keepArticleIds?: readonly string[];
  findArticles: (query: string, limit: number) => Promise<readonly Article[]>;
}

export interface EvidenceCorpus extends MapAgentContext {
  curation: () => EvidenceCuration;
}

function titleKey(title: string): string {
  return title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function words(text: string): Set<string> {
  return new Set(text.toLocaleLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []);
}

function similarity(first: string, second: string): number {
  const a = words(first), b = words(second);
  if (!a.size || !b.size) return 0;
  const shared = [...a].filter(word => b.has(word)).length;
  return shared / (a.size + b.size - shared);
}

/** Share of the query's words found in the title, matching on word beginnings. */
function queryShare(query: string, title: string): number {
  const stems = (text: string): string[] => (text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(word => word.slice(0, 5));
  const queryStems = [...new Set(stems(query))];
  const titleStems = new Set(stems(title));
  return queryStems.length ? queryStems.filter(stem => titleStems.has(stem)).length / queryStems.length : 0;
}

function bodyText(article: Article): string {
  return String(article.text || article.content_md || "").trim();
}

/** The evidence one planning run may widen by searching and narrow by hiding. */
export function createEvidenceCorpus({ query = "", articles, keepArticleIds = [], findArticles }: EvidenceCorpusOptions): EvidenceCorpus {
  const original = [...articles];
  const kept = new Set(keepArticleIds);
  const hideLimit = Math.floor(original.length / 3);
  const offTopicLimit = Math.floor(original.length / 5);
  const added: Article[] = [];
  const hidden = new Map<string, HiddenArticle>();
  const searches: EvidenceCuration["searches"] = [];
  const all = (): Article[] => [...original, ...added];
  const visible = (): Article[] => all().filter(({ id }) => !hidden.has(id));

  // The model proposes; the text has to support it.
  const unsupported = (article: Article, { reason, duplicateOf }: HideArticleRequest): string | null => {
    if (reason === "too_thin") return bodyText(article).length < THIN_TEXT_CHARACTERS ? null : `Its text has ${bodyText(article).length} characters, so it is not thin.`;
    if (reason === "duplicate") {
      const source = visible().find(({ id }) => id === duplicateOf && id !== article.id);
      if (!source) return "duplicateOf must name another visible article.";
      return similarity(bodyText(article), bodyText(source)) >= DUPLICATE_TEXT_SIMILARITY
        || similarity(article.title, source.title) >= DUPLICATE_TITLE_SIMILARITY ? null : "Its text does not repeat that article.";
    }
    if (queryShare(query, article.title) >= ON_TOPIC_TITLE_SHARE) return "Its title matches the reader's search.";
    return [...hidden.values()].filter(entry => entry.reason === "off_topic").length < offTopicLimit ? null : "Too many articles are already hidden as off topic.";
  };

  return {
    get articles() { return visible(); },
    async searchNews(query) {
      if (searches.length >= MAX_FOLLOW_UP_SEARCHES) throw new Error(`Only ${MAX_FOLLOW_UP_SEARCHES} follow-up searches are allowed.`);
      const search = { query, addedCount: 0 };
      searches.push(search);
      const found = await findArticles(query, MAX_ARTICLES_PER_SEARCH);
      const newArticles: Article[] = [];
      // Known ids and titles are read after the wait, so parallel searches cannot add one story twice.
      const ids = new Set(all().map(({ id }) => id));
      const titles = new Set(all().map(({ title }) => titleKey(title)));
      for (const article of found) {
        if (newArticles.length >= MAX_ARTICLES_PER_SEARCH || all().length + newArticles.length >= MAX_CORPUS_ARTICLES) break;
        if (ids.has(article.id) || titles.has(titleKey(article.title))) continue;
        ids.add(article.id);
        titles.add(titleKey(article.title));
        newArticles.push(article);
      }
      added.push(...newArticles);
      search.addedCount = newArticles.length;
      return newArticles;
    },
    hideArticles(requests: readonly HideArticleRequest[]) {
      const newlyHidden: HiddenArticle[] = [];
      const refused: { articleId: string; reason: string }[] = [];
      for (const request of requests) {
        const { articleId, reason, duplicateOf, explanation } = request;
        const article = visible().find(({ id }) => id === articleId);
        if (!article) refused.push({ articleId, reason: "Not in the visible corpus." });
        else if (kept.has(articleId)) refused.push({ articleId, reason: "The reader chose to keep this article." });
        else if (visible().length <= MINIMUM_VISIBLE_ARTICLES) refused.push({ articleId, reason: "Too few articles would remain." });
        else if (original.some(({ id }) => id === articleId)
          && original.filter(({ id }) => hidden.has(id)).length >= hideLimit) refused.push({ articleId, reason: "At most a third of the reader's articles may be hidden." });
        else if (!explanation) refused.push({ articleId, reason: "Give the reader a one-sentence explanation." });
        else if (unsupported(article, request)) refused.push({ articleId, reason: unsupported(article, request) ?? "" });
        else {
          const entry = { articleId, reason, duplicateOf, explanation };
          hidden.set(articleId, entry);
          newlyHidden.push(entry);
        }
      }
      return { hidden: newlyHidden, refused };
    },
    curation: () => ({
      added: added.filter(({ id }) => !hidden.has(id)),
      hidden: [...hidden.values()].filter(({ articleId }) => original.some(({ id }) => id === articleId)),
      searches: searches.map(search => ({ ...search })),
    }),
  };
}
