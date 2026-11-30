"use client";

import type { ChangeEvent, FormEvent } from "react";
import type { CoverageSearchController } from "./useCoverageSearch";

interface SearchFormHandlers {
  submit: (event: FormEvent<HTMLFormElement>) => void;
  changeQuery: (event: ChangeEvent<HTMLInputElement>) => void;
  changeWindowDays: (event: ChangeEvent<HTMLSelectElement>) => void;
  changeArticleLimit: (event: ChangeEvent<HTMLSelectElement>) => void;
  changeFullTextOnly: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function useSearchForm(search: CoverageSearchController): SearchFormHandlers {
  return {
    submit: event => {
      event.preventDefault();
      if (!search.isLoading && search.query.trim()) void search.search();
    },
    changeQuery: event => search.changeQuery(event.target.value),
    changeWindowDays: event => search.changeWindowDays(Number(event.target.value)),
    changeArticleLimit: event => search.changeArticleLimit(Number(event.target.value)),
    changeFullTextOnly: event => search.changeFullTextOnly(event.target.checked),
  };
}
