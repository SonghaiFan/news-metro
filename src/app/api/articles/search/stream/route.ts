import { searchArticles } from "@/server/news-api.mjs";

export const runtime = "nodejs";

const encoder = new TextEncoder();

type SearchArticlesWithProgress = (
  request: unknown,
  options: { onArticle: (article: unknown, progress: unknown) => void },
) => Promise<unknown>;

const searchArticlesWithProgress = searchArticles as unknown as SearchArticlesWithProgress;

function event(controller: ReadableStreamDefaultController<Uint8Array>, payload: unknown): void {
  controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
}

export async function POST(request: Request): Promise<Response> {
  const body = await request.json();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const result = await searchArticlesWithProgress({ ...body, fullTextOnly: true }, {
          onArticle: (article: unknown, progress: unknown) => event(controller, { type: "article", article, progress }),
        });
        event(controller, { type: "complete", result });
      } catch (error) {
        event(controller, { type: "error", error: error instanceof Error ? error.message : "Full-text search failed." });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
