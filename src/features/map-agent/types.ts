import type { Article } from "@/domain/articles.ts";
import type {
  MapQualityFeedback,
  MapQualityMeasurements,
} from "@/domain/mapQuality.ts";

export interface MapAgentContext {
  articles: readonly Article[];
  mapQualityMeasurements?: MapQualityMeasurements;
  /** Adds readable articles to the corpus and returns only the new ones. */
  searchNews?: (query: string) => Promise<readonly Article[]>;
  hideArticles?: (requests: readonly HideArticleRequest[]) => HideArticlesResult;
}

export interface HideArticleRequest {
  articleId: string;
  reason: "off_topic" | "duplicate" | "too_thin";
  /** The visible article a duplicate repeats; empty for other reasons. */
  duplicateOf: string;
  /** One sentence shown to the reader. */
  explanation: string;
}

export type HiddenArticle = HideArticleRequest;

export interface HideArticlesResult {
  hidden: HiddenArticle[];
  refused: { articleId: string; reason: string }[];
}

/** What a planning run changed about the reader's coverage. */
export interface EvidenceCuration {
  added: Article[];
  hidden: HiddenArticle[];
  searches: { query: string; addedCount: number }[];
}

export interface GetArticleDetailsInput {
  articleIds: readonly string[];
}

export interface ArticleDetails {
  id: string;
  title: string;
  publisher: string | null;
  publishedAt: string;
  fullText: string;
}

export interface CorpusArticleEntry {
  id: string;
  title: string;
  publisher: string | null;
  publishedAt: string;
  hasFullText: boolean;
}

export interface ArticleCorpusInspection {
  articleCount: number;
  readableArticleCount: number;
  dateRange: {
    start: string;
    end: string;
  } | null;
  catalogOrder: "chronological";
  articles: CorpusArticleEntry[];
}

export type MapEvaluation = MapQualityFeedback;

export interface FunctionToolDefinition {
  type: "function";
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  strict: true;
}

export interface MapAgentFunctionCall {
  type: "function_call";
  callId: string;
  name: string;
  argumentsJson: string;
}

export interface MapAgentFunctionCallOutput {
  type: "function_call_output";
  call_id: string;
  output: string;
}

export interface MapAgentModelRequest {
  instructions: string;
  input: readonly unknown[];
  tools: readonly FunctionToolDefinition[];
  responseFormat?: MapAgentResponseFormat;
  toolChoice?: "auto" | "required" | "none" | {
    type: "function";
    name: string;
  };
}

export interface MapAgentResponseFormat {
  type: "json_schema";
  name: string;
  strict: true;
  schema: Record<string, unknown>;
}

export interface MapAgentModelResponse {
  output: readonly unknown[];
  outputText: string;
}

export type MapAgentModelClient = (
  request: MapAgentModelRequest,
) => Promise<MapAgentModelResponse>;

export interface MapAgentSessionResult {
  finalText: string;
  finalOutput: readonly unknown[];
  turnCount: number;
  toolCallCount: number;
}

export type MapAgentActivityStage =
  | "reviewing"
  | "reading"
  | "searching"
  | "hiding"
  | "designing"
  | "compiling"
  | "repairing"
  | "complete";

export interface MapAgentActivity {
  stage: MapAgentActivityStage;
  message: string;
}

export type MapAgentActivityListener = (
  activity: MapAgentActivity,
) => void;
