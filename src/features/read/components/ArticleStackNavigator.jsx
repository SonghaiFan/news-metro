export function ArticleStackNavigator({
  currentStackIndex,
  nextStackArticle,
  previousStackArticle,
  selectStackArticle,
  stationArticles,
  stationName,
}) {
  return <nav className="article-stack-switcher" aria-label={`Articles at ${stationName || "this station"}. Use the left and right arrow keys to move between them.`}>
      <span className="sr-only" aria-live="polite">Article {currentStackIndex + 1} of {stationArticles.length}</span>
      <button
        className="article-stack-arrow is-previous"
        type="button"
        aria-label={`Previous article at this station: ${previousStackArticle.title}`}
        onClick={() => selectStackArticle(previousStackArticle, "previous")}
      ><span aria-hidden="true">←</span></button>
      <button
        className="article-stack-arrow is-next"
        type="button"
        aria-label={`Next article at this station: ${nextStackArticle.title}`}
        onClick={() => selectStackArticle(nextStackArticle, "next")}
      ><span aria-hidden="true">→</span></button>
    </nav>;
}
