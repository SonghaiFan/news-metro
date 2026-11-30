"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeSearchQuery, searchQueryProblem } from "@/lib/coverage/searchQuery.js";
import { DEFAULT_SEARCH_WINDOW_DAYS, normalizeSearchWindowDays } from "@/lib/coverage/searchWindow.js";
import { DEFAULT_SEARCH_ARTICLE_LIMIT, normalizeSearchArticleLimit } from "@/lib/coverage/searchArticleLimit.js";
import { searchCoverage } from "@/features/search/services/searchCoverage.ts";
import type { CoverageArticle, CoverageRequest, CoverageResult } from "@/features/search/types.ts";

interface SearchLifecycle {
  confirmReplacement: () => Promise<boolean>;
  beginCoverage: () => void;
  receiveArticle: (article: CoverageArticle) => void;
  completeCoverage: (coverage: CoverageResult) => void;
}

export interface CoverageSearchController {
  query: string;
  searchWindowDays: number;
  searchArticleLimit: number;
  isFullTextOnly: boolean;
  isLoading: boolean;
  searchError: Error | null;
  editionQuery: string;
  editionWindowDays: number;
  editionArticleLimit: number;
  editionFullTextOnly: boolean;
  isEditionComplete: boolean;
  changeQuery: (query: string) => void;
  changeWindowDays: (days: number) => void;
  changeArticleLimit: (limit: number) => void;
  changeFullTextOnly: (isEnabled: boolean) => void;
  search: (topic?: string) => Promise<void>;
}

export function useCoverageSearch(
  lifecycle: SearchLifecycle,
  initialEdition: CoverageRequest | null = null,
): CoverageSearchController {
  const [query, setQuery] = useState(initialEdition?.query ?? "");
  const [searchWindowDays, setSearchWindowDays] = useState(
    initialEdition?.windowDays ?? DEFAULT_SEARCH_WINDOW_DAYS,
  );
  const [searchArticleLimit, setSearchArticleLimit] = useState(
    initialEdition?.maxArticles ?? DEFAULT_SEARCH_ARTICLE_LIMIT,
  );
  const [isFullTextOnly, setIsFullTextOnly] = useState(initialEdition?.fullTextOnly ?? false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchError, setSearchError] = useState<Error | null>(null);
  const [edition, setEdition] = useState<CoverageRequest | null>(initialEdition);
  const [isEditionComplete, setIsEditionComplete] = useState(Boolean(initialEdition));
  const generationRef = useRef(0);
  useEffect(() => () => { generationRef.current += 1; }, []);

  async function search(topic = query): Promise<void> {
    const problem = searchQueryProblem(topic);
    if (problem) { setSearchError(new Error(problem)); return; }
    const request: CoverageRequest = {
      query: normalizeSearchQuery(topic), windowDays: searchWindowDays,
      maxArticles: searchArticleLimit, fullTextOnly: isFullTextOnly,
    };
    setQuery(request.query);
    if (!await lifecycle.confirmReplacement()) return;
    const generation = ++generationRef.current;
    const isCurrent = (): boolean => generation === generationRef.current;
    setEdition(request);
    setIsLoading(true);
    setIsEditionComplete(false);
    setSearchError(null);
    try {
      lifecycle.beginCoverage();
      const coverage = await searchCoverage(request, article => {
        if (isCurrent()) lifecycle.receiveArticle(article);
      });
      if (!isCurrent()) return;
      if (!coverage.articles.length) throw new Error(`No coverage found for “${request.query}”. Try different wording, or a broader topic.`);
      lifecycle.completeCoverage(coverage);
      setIsEditionComplete(true);
    } catch (reason) {
      if (isCurrent()) setSearchError(reason instanceof Error ? reason : new Error("Could not load coverage."));
    } finally {
      if (isCurrent()) setIsLoading(false);
    }
  }

  return {
    query, searchWindowDays, searchArticleLimit, isFullTextOnly, isLoading, searchError, isEditionComplete,
    editionFullTextOnly: edition?.fullTextOnly ?? false,
    editionQuery: edition?.query ?? "",
    editionWindowDays: edition?.windowDays ?? DEFAULT_SEARCH_WINDOW_DAYS,
    editionArticleLimit: edition?.maxArticles ?? DEFAULT_SEARCH_ARTICLE_LIMIT,
    changeQuery: value => { setQuery(value); setSearchError(null); },
    changeWindowDays: value => { setSearchWindowDays(normalizeSearchWindowDays(value)); setSearchError(null); },
    changeArticleLimit: value => { setSearchArticleLimit(normalizeSearchArticleLimit(value)); setSearchError(null); },
    changeFullTextOnly: value => { setIsFullTextOnly(value); setSearchError(null); },
    search,
  };
}
