import { jsonError } from '@/server/api-response.mjs';
import { editMapContext } from '@/server/news-api.mjs';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try { return Response.json(await editMapContext(await request.json())); }
  catch (error) { return jsonError(error); }
}
