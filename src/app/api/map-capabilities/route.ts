import { availableMapCapabilities } from "@/server/news-api.mjs";

export const runtime = "nodejs";

export async function GET() {
  return Response.json(availableMapCapabilities());
}
