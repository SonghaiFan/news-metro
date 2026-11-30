import { jsonError } from "@/server/api-response.mjs";
import { loadArticleContent } from "@/server/news-api.mjs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    return Response.json(await loadArticleContent(await request.json()));
  } catch (error) {
    return jsonError(error);
  }
}
