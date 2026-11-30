import { jsonError } from '@/server/api-response.mjs';
import { editMapScope } from '@/domain/editMapScope.js';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  try { return Response.json(editMapScope(await request.json())); }
  catch (error) { return jsonError(error); }
}
