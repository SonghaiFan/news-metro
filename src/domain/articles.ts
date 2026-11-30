/** Shared article shape at the retrieval, reader and map boundaries. */
export interface Article {
  id: string;
  title: string;
  timestamp: string;
  publisher?: string;
  content_status?: string;
  content_md?: string;
  text?: string;
  content_error?: string;
  content_parser?: string;
  content_cache_version?: number;
  image_url?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  rss_url?: string;
  resolved_url?: string;
  full_text_url?: string;
  semanticY?: number;
  embeddingText?: string;
}
