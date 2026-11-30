import type { ReactElement } from "react";
import type { SavedEdition } from "@/features/shortcuts/services/savedEdition.ts";

import { FEATURED_STORIES, type FeaturedStory } from "@/features/shortcuts/services/featuredEditions.ts";

interface ShortcutWallProps {
  savedEditions: SavedEdition[];
  isLoading: boolean;
  onOpenSaved: (edition: SavedEdition) => void;
  onRemoveSaved: (edition: SavedEdition) => void;
  onOpenFeatured: (story: FeaturedStory) => void;
}

interface RouteArt { color: string; path: string; stops: [number, number][] }

const ART: RouteArt[] = [
  { color: "var(--mondrian-blue)", path: "M0 76H112L160 28H320", stops: [[64, 76], [160, 28], [256, 28]] },
  { color: "var(--mondrian-red)", path: "M72 0V20L124 72H320", stops: [[124, 72], [196, 72], [264, 72]] },
  { color: "var(--mondrian-yellow)", path: "M0 50H320", stops: [[64, 50], [160, 50], [256, 50]] },
  { color: "var(--ink)", path: "M0 26H140L190 76H320", stops: [[64, 26], [190, 76], [264, 76]] },
];
const CARD = "flex h-full flex-col items-stretch justify-start overflow-hidden w-full border border-line bg-white p-0 text-left text-ink no-underline enabled:hover:border-ink hover:border-ink disabled:opacity-40";

function Art({ index }: { index: number }): ReactElement {
  const { color, path, stops } = ART[index % ART.length];
  return <svg className="block h-[100px] w-full shrink-0 border-b border-line" viewBox="0 0 320 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path d={path} fill="none" stroke={color} strokeWidth="10" strokeLinejoin="round" />
    {stops.map(([x, y]) => <circle key={x} cx={x} cy={y} r="11" fill="white" stroke="var(--ink)" strokeWidth="3.5" />)}
  </svg>;
}

function Caption({ label, title }: { label: string; title: string }): ReactElement {
  return <span className="block px-4 pt-3 max-[480px]:px-3">
    <span className="block truncate font-sans text-xs text-muted">{label}</span>
    <span className="mt-1 line-clamp-2 font-editorial text-[18px] leading-tight font-bold [overflow-wrap:anywhere]">{title}</span>
  </span>;
}

function savedLabel({ articles, savedAt }: SavedEdition): string {
  const date = new Date(savedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  return `${date} · ${articles.length} ${articles.length === 1 ? "article" : "articles"}`;
}

export function ShortcutWall({ savedEditions, isLoading, onOpenSaved, onRemoveSaved, onOpenFeatured }: ShortcutWallProps): ReactElement {
  return <ul className="m-0 list-none grid auto-rows-[196px] grid-cols-4 gap-5 p-0 max-[1100px]:grid-cols-3 max-[800px]:grid-cols-2 max-[800px]:gap-3" aria-label="Saved and featured news maps">
    {savedEditions.map((edition, index) => {
      const image = edition.articles.find(({ image_url: url }) => url)?.image_url;
      return <li key={edition.key} className="group relative min-w-0">
        <button type="button" className={CARD} onClick={() => onOpenSaved(edition)}>
          {image ? <img className="block h-[100px] w-full shrink-0 border-b border-line bg-control object-cover" src={image} alt="" loading="lazy" referrerPolicy="no-referrer"
            onError={event => { event.currentTarget.hidden = true; event.currentTarget.style.display = "none"; }} /> : <Art index={index} />}
          <Caption label={savedLabel(edition)} title={edition.query} />
        </button>
        <button type="button" aria-label={`Remove ${edition.query}`} onClick={() => onRemoveSaved(edition)}
          className="absolute top-2 right-2 grid size-8 place-items-center border border-line bg-white p-0 text-base text-ink opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:size-9 pointer-coarse:opacity-100">×</button>
      </li>;
    })}
    {FEATURED_STORIES.map((story, index) => <li key={story.id} className="min-w-0">
      <button type="button" className={CARD} disabled={isLoading} onClick={() => onOpenFeatured(story)}>
        <Art index={savedEditions.length + index} /><Caption label="Fictional example · compare maps" title={story.title} />
      </button>
    </li>)}
    <li className="min-w-0">
      <a className={CARD} href="/demo"><Art index={savedEditions.length + FEATURED_STORIES.length} /><Caption label="Demo · fictional" title="Melbourne clean-energy transition" /></a>
    </li>
  </ul>;
}
