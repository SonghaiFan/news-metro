import { ArticleReaderArticle } from "@/features/read/components/ArticleReaderArticle";
import { ArticleReaderNeighbors } from "@/features/read/components/ArticleReaderNeighbors";
import { useArticleReaderContext } from "@/features/read/hooks/useArticleReaderContext";
import { useArticleReaderDialog } from "@/features/read/hooks/useArticleReaderDialog";
import { cx } from "@/components/ui";

// The class names stay as hooks for the rules that still select the reader from
// outside it: the reduced-motion block, and the card-shuffle animations on the
// stack, which are not converted yet.
const BACKDROP = [
  "article-reader-backdrop",
  "fixed inset-0 z-[110] grid items-center justify-items-center",
  "p-[clamp(1rem,3vw,3rem)] bg-[#00000038] [backdrop-filter:blur(7px)]",
  "animate-[article-reader-fade-in_150ms_ease-out] motion-reduce:animate-none",
  "[@media(prefers-reduced-transparency:reduce)]:[backdrop-filter:none]",
  // Narrow viewports anchor the sheet to the top instead of centring it.
  "max-[800px]:items-start max-[800px]:p-3",
].join(" ");
const SHELL = "article-reader-shell relative isolate min-w-0";
const SHELL_PAGE = "w-[min(100%,68rem)]";
// The map reader leaves room for the route neighbours either side.
const SHELL_MAP = "map-reader w-[min(calc(100%-16rem),60rem)] max-[800px]:flex max-[800px]:w-full max-[800px]:max-h-[calc(100dvh-1.5rem)] max-[800px]:flex-col";

export function ArticleReaderModal({
  article,
  articles = [],
  mapRelations = null,
  stackArticleIds = [],
  mapReader = false,
  onClose,
  onSelectArticle = null,
  onSelectStackArticle = null,
}) {
  const reader = useArticleReaderContext({
    article,
    articles,
    mapRelations,
    stackArticleIds,
  });
  const dialog = useArticleReaderDialog({
    articleId: article?.id,
    onClose,
    onSelectStackArticle,
    previousStackArticle: reader.previousStackArticle,
    nextStackArticle: reader.nextStackArticle,
    stationArticleIds: reader.stationArticleIds,
  });

  if (!article) return null;
  return <div className={BACKDROP} role="presentation" onPointerDown={(event) => {
    if (event.target === event.currentTarget) dialog.onCloseRef.current?.();
  }}>
    <div
      ref={dialog.dialogRef}
      className={cx(SHELL, mapReader ? SHELL_MAP : SHELL_PAGE)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-title"
      tabIndex={-1}
    >
      {mapReader ? <ArticleReaderNeighbors
        articleById={reader.articleById}
        neighborGroups={reader.neighborGroups}
        onSelectArticle={onSelectArticle}
      /> : null}
      <ArticleReaderArticle
        article={article}
        closeButtonRef={dialog.closeButtonRef}
        currentStackIndex={reader.currentStackIndex}
        hasArticleStack={reader.hasArticleStack}
        mapReader={mapReader}
        nextStackArticle={reader.nextStackArticle}
        onClose={() => dialog.onCloseRef.current?.()}
        previousStackArticle={reader.previousStackArticle}
        readerContext={reader.readerContext}
        selectStackArticle={dialog.selectStackArticle}
        stackMotion={dialog.stackMotion}
        stationArticles={reader.stationArticles}
      />
    </div>
  </div>;
}
