import { useRef, useState } from "react";

export function useReadingState(initialEdition = null) {
  const [articles, setArticles] = useState(() => initialEdition?.articles ?? []);
  const [range, setRange] = useState(() => initialEdition?.window ?? null);
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [readerArticle, setReaderArticle] = useState(null);
  const articlesRef = useRef(articles);
  articlesRef.current = articles;

  return {
    articles,
    articlesRef,
    range,
    readerArticle,
    selectedArticle,
    setArticles,
    setRange,
    setReaderArticle,
    setSelectedArticle,
  };
}
