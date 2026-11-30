import { jsonError } from "@/server/api-response.mjs";
import { suggestMapPlans } from "@/server/plan-suggestions.mjs";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    return Response.json(await suggestMapPlans(await request.json()));
  } catch (error) {
    return jsonError(error);
  }
}
