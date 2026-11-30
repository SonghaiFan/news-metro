"use client";

import type { ReactElement } from "react";
import type { CoverageSearchController } from "@/features/search/hooks/useCoverageSearch";
import { useSearchForm } from "@/features/search/hooks/useSearchForm";
import { MAX_SEARCH_QUERY_LENGTH } from "@/lib/coverage/searchQuery";
import { SEARCH_ARTICLE_LIMIT_OPTIONS } from "@/lib/coverage/searchArticleLimit";
import { SEARCH_WINDOW_OPTIONS, searchWindowLabel } from "@/lib/coverage/searchWindow";

interface QuestionComposerProps {
  search: CoverageSearchController;
  hasCurrentMap: boolean;
}

export function QuestionComposer({ search, hasCurrentMap }: QuestionComposerProps): ReactElement {
  const { query, searchWindowDays: windowDays, searchArticleLimit: articleLimit,
    isFullTextOnly, isLoading, searchError } = search;
  const { submit, changeQuery, changeWindowDays, changeArticleLimit, changeFullTextOnly } = useSearchForm(search);
  return <form className="news-search w-full" onSubmit={submit}>
    <label className="sr-only" htmlFor="news-map-topic">Search the news</label>
    <div className="news-search-field flex items-center gap-3 rounded-none border-2 border-[#111] bg-white py-1.5 pr-1.5 pl-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-deep max-[720px]:pl-3">
      <svg className="h-6 w-6 shrink-0 text-ink" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>
      <input id="news-map-topic" type="search" name="keywords" autoComplete="off" enterKeyHint="search"
        className="news-search-input h-11 w-full min-w-0 border-0 bg-transparent font-sans text-base text-ink outline-none placeholder:text-muted focus-visible:outline-none"
        maxLength={MAX_SEARCH_QUERY_LENGTH} value={query} onChange={changeQuery}
        aria-describedby="news-map-topic-hint" placeholder="Search the news" />
      <button className="news-search-submit grid size-11 shrink-0 place-items-center rounded-[3px] border-0 bg-accent-deep p-0 text-lg text-white disabled:bg-transparent disabled:text-muted" aria-label={isLoading ? "Loading coverage" : "Read coverage"} title="Read coverage"
        disabled={isLoading || !query.trim()} aria-busy={isLoading}><span aria-hidden="true">{isLoading ? "…" : "→"}</span></button>
    </div>
    <details className="group mx-auto mt-4 w-fit max-w-full">
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 font-sans text-[13px] text-muted [&::-webkit-details-marker]:hidden">
        <span className="font-medium text-ink">Advanced search</span>
        <span aria-hidden="true">·</span>
        <span>{searchWindowLabel(windowDays)} · {articleLimit} articles</span>
        <span className="transition-transform duration-150 group-open:rotate-180" aria-hidden="true">⌄</span>
      </summary>
      <div className="mt-3 grid grid-cols-2 gap-3 border-l border-line pl-3 max-[520px]:grid-cols-1">
        <label className="grid gap-1.5 font-sans text-xs font-medium text-muted" htmlFor="news-map-window">
          Coverage period
          <select id="news-map-window" name="windowDays" value={windowDays} onChange={changeWindowDays}
            className="h-10 border border-line bg-panel px-2.5 text-sm font-normal text-ink outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            {SEARCH_WINDOW_OPTIONS.map(({ days, label }) => <option key={days} value={days}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 font-sans text-xs font-medium text-muted" htmlFor="news-map-limit">
          Number of articles
          <select id="news-map-limit" name="articleLimit" value={articleLimit} onChange={changeArticleLimit}
            className="h-10 border border-line bg-panel px-2.5 text-sm font-normal text-ink outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            {SEARCH_ARTICLE_LIMIT_OPTIONS.map(({ count, label }) => <option key={count} value={count}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className="mt-3 flex cursor-pointer items-start gap-2.5 border-l border-line pl-3 font-sans text-sm text-ink">
        <input type="checkbox" checked={isFullTextOnly} onChange={changeFullTextOnly}
          className="mt-0.5 size-4 accent-ink" />
        <span><span className="font-medium">Full text only</span><span className="block pt-0.5 text-[12px] text-muted">Searches for up to 3 minutes. Readable stories appear as they are found; unavailable publishers are discarded.</span></span>
      </label>
    </details>
    <p id="news-map-topic-hint" className="news-search-hint sr-only">Search up to {articleLimit} matching articles from the {searchWindowLabel(windowDays).toLowerCase()}.</p>
    {searchError ? <p role="alert" className="mt-3 text-sm text-red-700">{searchError.message}</p> : null}
    {hasCurrentMap ? <p className="mt-3 text-[13px] text-muted">Your current map is kept until you confirm a new search.</p> : null}
  </form>;
}
