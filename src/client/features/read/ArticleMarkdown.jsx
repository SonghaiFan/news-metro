import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { memo, useMemo, useState } from "react";
import { articleImageProxyUrl, isContentImageSize, isContentImageSource } from "@/lib/articles/articleImage";

const REMARK_PLUGINS = [remarkGfm];

function articleBody(markdown, title) {
  const lines = markdown.trim().split(/\r?\n/);
  const firstHeading = lines[0]?.replace(/^#\s+/, "").trim();
  return firstHeading === String(title ?? "").trim()
    ? lines.slice(1).join("\n").trimStart()
    : markdown;
}

function safeArticleLink(href, baseUrl) {
  if (!href) return null;
  try {
    const url = new URL(href, baseUrl);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function articleImageName(src, baseUrl) {
  try {
    return decodeURIComponent(new URL(src, baseUrl).pathname.split("/").at(-1))
      .replace(/-\d+x\d+(?=\.[^.]+$)/, "")
      .toLowerCase();
  } catch {
    return null;
  }
}

function ArticleBodyImage({ src, alt }) {
  const [invalidSrc, setInvalidSrc] = useState(null);
  const imageSrc = articleImageProxyUrl(src);
  if (invalidSrc === src) return null;
  if (!imageSrc) return null;
  return <span className="article-reader-body-image">
    <img
      src={imageSrc}
      alt={alt ?? ""}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={({ currentTarget }) => {
        if (!isContentImageSize(currentTarget.naturalWidth, currentTarget.naturalHeight)) {
          setInvalidSrc(src);
        }
      }}
      onError={() => setInvalidSrc(src)}
    />
  </span>;
}

export const ArticleMarkdown = memo(function ArticleMarkdown({ content, title, sourceUrl, leadImageUrl }) {
  const leadImageName = articleImageName(leadImageUrl, sourceUrl);
  const components = useMemo(() => ({
    table({ children }) {
      return <div className="article-table-scroll"><table>{children}</table></div>;
    },
    p({ children }) {
      return <p>{children}</p>;
    },
    a({ href, children }) {
      const safeHref = safeArticleLink(href, sourceUrl);
      return safeHref
        ? <a href={safeHref} target="_blank" rel="noreferrer">{children}</a>
        : <span>{children}</span>;
    },
    img({ src, alt }) {
      const safeSrc = safeArticleLink(src, sourceUrl);
      return safeSrc?.startsWith("http")
        && isContentImageSource(safeSrc)
        && articleImageName(safeSrc, sourceUrl) !== leadImageName
        ? <ArticleBodyImage src={safeSrc} alt={alt} />
        : null;
    },
  }), [leadImageName, sourceUrl]);
  return <div className="article-markdown">
    <Markdown
      remarkPlugins={REMARK_PLUGINS}
      components={components}
    >
      {articleBody(content, title)}
    </Markdown>
  </div>;
});
