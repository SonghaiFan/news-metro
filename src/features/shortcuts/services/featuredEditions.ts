import type { EditionSnapshot } from "@/features/shortcuts/services/savedEdition.ts";

export interface FeaturedStory { id: string; title: string }
export type FeaturedEdition = EditionSnapshot & { isFeatured: true };

/** Authored fictional editions in public/featured; no publisher content is bundled. */
export const FEATURED_STORIES: FeaturedStory[] = [
  { id: "minerals", title: "Critical minerals · fictional example" },
  { id: "chips", title: "Chip supply · fictional example" },
  { id: "housing", title: "Housing · fictional example" },
  { id: "socialmedia", title: "Digital communities · fictional example" },
  { id: "datacentres", title: "Data centre energy · fictional example" },
];

export async function loadFeaturedEdition(id: string): Promise<FeaturedEdition> {
  const response = await fetch(`/featured/${encodeURIComponent(id)}.json`);
  if (!response.ok) throw new Error("This featured story could not be loaded. Try again.");
  return { ...await response.json() as EditionSnapshot, isFeatured: true };
}
