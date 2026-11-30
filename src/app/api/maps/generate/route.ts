import { jsonError } from "@/server/api-response.mjs";
import { generateNewsMap } from "@/server/map-service.mjs";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try { return Response.json(await generateNewsMap(await request.json())); }
  catch (error) { return jsonError(error); }
}
