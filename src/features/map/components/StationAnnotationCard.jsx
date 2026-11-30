import { stationCoverImageUrl } from "@/lib/map/stationCoverImage";
import {
  formatStationAnnotationDate,
  formatStationAnnotationTitle,
  STATION_ANNOTATION_CARD,
} from "@/lib/map/stationAnnotation";

export function StationAnnotationCard({ article }) {
  const coverImageUrl = stationCoverImageUrl(article);
  const title = formatStationAnnotationTitle(article.title, 0).split("\n");
  return <article
    className="grid overflow-hidden rounded-md border border-[#c7c6c2] bg-[#fffefd] p-3 shadow-[0_2px_8px_rgb(20_20_20_/_12%)]"
    style={{
      width: STATION_ANNOTATION_CARD.width,
      minHeight: STATION_ANNOTATION_CARD.height,
      gridTemplateColumns: `${STATION_ANNOTATION_CARD.imageSize}px minmax(0, 1fr)`,
      columnGap: STATION_ANNOTATION_CARD.textGap,
    }}
  >
    {coverImageUrl ? <img
      src={coverImageUrl}
      alt=""
      className="row-span-3 size-[70px] rounded-[3px] bg-[#e6e4df] object-cover"
    /> : null}
    <p className={coverImageUrl ? "min-w-0 font-serif text-[10px] leading-4 text-[#62616a]" : "col-span-2 min-w-0 font-serif text-[10px] leading-4 text-[#62616a]"}>
      {formatStationAnnotationDate(article.timestamp)}
    </p>
    <h3 className={coverImageUrl ? "min-w-0 font-serif text-[12px] font-normal leading-[14px] text-[#1d1c22]" : "col-span-2 min-w-0 font-serif text-[12px] font-normal leading-[14px] text-[#1d1c22]"}>
      {title.map((line, index) => <span key={`${line}-${index}`} className="block truncate">{line}</span>)}
    </h3>
    <p className={coverImageUrl ? "self-end min-w-0 truncate font-sans text-[9px] leading-3 text-[#76747a]" : "col-span-2 self-end min-w-0 truncate font-sans text-[9px] leading-3 text-[#76747a]"}>
      {article.publisher || "Source"}
    </p>
  </article>;
}
