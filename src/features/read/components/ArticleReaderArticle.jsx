import { useState } from "react";
import { articleImageProxyUrl, isContentImageSize } from "@/lib/articles/articleImage";
import { ArticleMarkdown } from "@/client/features/read/ArticleMarkdown";
import { ArticleStackNavigator } from "@/features/read/components/ArticleStackNavigator";
import { cx } from "@/components/ui";

// `article-reader-modal` and `article-reader-body` are kept as hooks: the card
// shuffle animations and the `.article-markdown` typography still select them.
const MODAL = [
  "article-reader-modal",
  "relative z-[2] flex w-full min-w-0 flex-col overflow-hidden",
  "rounded-[3px] border-0 bg-panel shadow-popover motion-reduce:animate-none",
].join(" ");
const MODAL_PAGE = "max-h-[min(92dvh,58rem)]";
const MODAL_MAP = "max-h-[min(78dvh,52rem)] max-[800px]:max-h-[calc(100dvh-4.5rem)]";

const HEADER = "flex items-start justify-between gap-6 border-b border-line px-7 py-6 max-[720px]:p-5";
const KICKER = "m-0 mb-[.4rem] font-sans text-xs/[1] font-bold tracking-normal normal-case text-muted";
const TITLE = "m-0 max-w-[58ch] font-editorial text-[clamp(22px,2.5vw,30px)]/[1.2] font-bold tracking-[-.02em]";
const TITLE_LINK = "text-inherit no-underline underline-offset-[.13em] hover:underline focus-visible:underline focus-visible:outline-1 focus-visible:outline-current focus-visible:outline-offset-[.16em]";
const HEADER_ACTIONS = "flex shrink-0 flex-col items-start gap-[.55rem]";
const CLOSE = [
  "size-8 min-h-8 shrink-0 rounded-[3px] border-0 bg-control px-[.72rem] py-[.48rem]",
  "[font-family:Arial,Helvetica,sans-serif] text-[23px]/[1] font-bold text-muted",
  "hover:bg-ink hover:text-[#fbfbf8] focus-visible:outline-2 focus-visible:outline-ink focus-visible:outline-offset-2",
].join(" ");

const BODY = [
  "article-reader-body",
  "min-h-0 flex-auto overflow-auto [scrollbar-gutter:stable] [overscroll-behavior:contain]",
  // A measure-limited column: the text never runs wider than 62 characters.
  "[padding:clamp(1.3rem,3vw,2.8rem)_max(1.2rem,calc((100%_-_62ch)_/_2))]",
  "font-editorial text-[17px]/[1.65]",
].join(" ");
const IMAGE = "mt-0 mr-0 mb-6 ml-0 overflow-hidden rounded-[3px] [&_img]:block [&_img]:h-auto [&_img]:w-full [&_img]:max-w-full";
const LOADING = "m-0 font-sans text-base/[1.7] text-[#555a55]";
const SKELETON = [
  "grid min-h-72 content-start gap-[1.05rem] pt-1",
  "[&>i]:block [&>i]:h-[.72rem] [&>i]:w-full [&>i]:bg-[#e1dfd7]",
  "[&>i]:animate-[article-reader-waiting_1.25s_ease-in-out_infinite] motion-reduce:[&>i]:animate-none",
  "[&>i:nth-of-type(2)]:w-[92%] [&>i:nth-of-type(3)]:w-[97%] [&>i:nth-of-type(4)]:w-[84%] [&>i:nth-of-type(5)]:w-[58%]",
].join(" ");

function isArticleContentPending(article) {
  return !article.content_status
    || article.content_status === "preview"
    || article.content_status === "queued"
    || article.content_status === "loading";
}

function ArticleLeadImage({ source }) {
  const [invalidSource, setInvalidSource] = useState(null);
  const imageSource = articleImageProxyUrl(source);
  if (!imageSource || invalidSource === source) return null;
  return <figure className={IMAGE}>
    <img
      src={imageSource}
      alt=""
      decoding="async"
      fetchPriority="high"
      onLoad={({ currentTarget }) => {
        if (!isContentImageSize(currentTarget.naturalWidth, currentTarget.naturalHeight)) {
          setInvalidSource(source);
        }
      }}
      onError={() => setInvalidSource(source)}
    />
  </figure>;
}

export function ArticleReaderArticle({
  article,
  closeButtonRef,
  currentStackIndex,
  hasArticleStack,
  mapReader = false,
  nextStackArticle,
  onClose,
  previousStackArticle,
  readerContext,
  selectStackArticle,
  stackMotion,
  stationArticles,
}) {
  const sourceUrl = article.full_text_url ?? article.resolved_url ?? article.rss_url;
  const stationName = readerContext?.station.name;
  return <div className={`article-reader-stack${hasArticleStack ? " has-stack" : ""}${stackMotion ? ` is-shuffling-${stackMotion}` : ""}`}>
    <section
      key={article.id}
      className={cx(MODAL, mapReader ? MODAL_MAP : MODAL_PAGE, stackMotion && `card-shuffle-${stackMotion}`)}
      aria-label="Article content"
    >
      <header className={HEADER}>
        <div>
          <p className={KICKER} aria-live="polite" aria-atomic="true">{article.publisher || "Source"}{hasArticleStack
            ? ` | Article ${currentStackIndex + 1} of ${stationArticles.length} at ${stationName || "this station"}`
            : ""}</p>
          <h2 className={TITLE} id="reader-title">{sourceUrl
            ? <a className={TITLE_LINK} href={sourceUrl} target="_blank" rel="noreferrer">
              {article.title}<span aria-hidden="true">&nbsp;↗</span>
            </a>
            : article.title}</h2>
        </div>
        <div className={HEADER_ACTIONS}>
          <button ref={closeButtonRef} className={CLOSE} type="button" aria-label="Close article reader" onClick={onClose}><span aria-hidden="true">×</span></button>
        </div>
      </header>
      <div className={BODY}>
        <ArticleLeadImage source={article.image_url} />
        {isArticleContentPending(article) ? <div className={SKELETON} role="status" aria-live="polite">
          <span className="sr-only">Preparing article text</span><i /><i /><i /><i /><i />
        </div> : article.content_md
          ? <ArticleMarkdown content={article.content_md} title={article.title} sourceUrl={sourceUrl} leadImageUrl={article.image_url} />
          : <p className={LOADING}>We couldn't fetch readable text for this article.{sourceUrl
            ? " Click the title above to open the original page in a new tab and read the full article."
            : " The original page URL is also unavailable."}</p>}
      </div>
    </section>
    {hasArticleStack ? <ArticleStackNavigator
      currentStackIndex={currentStackIndex}
      nextStackArticle={nextStackArticle}
      previousStackArticle={previousStackArticle}
      selectStackArticle={selectStackArticle}
      stationArticles={stationArticles}
      stationName={stationName}
    /> : null}
  </div>;
}
