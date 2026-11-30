import { NextRequest } from "next/server";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;
const PRIVATE_HOST = /^(?:localhost|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[0-1])\.)/i;

function publicImageUrl(source: string | null): URL | null {
  if (!source) return null;
  try {
    const url = new URL(source);
    if (!/^https?:$/.test(url.protocol) || PRIVATE_HOST.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

async function fetchPublicImage(source: URL): Promise<Response> {
  let current = source;
  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    const response = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(7_000),
    });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    await response.body?.cancel();
    const next = publicImageUrl(location ? new URL(location, current).href : null);
    if (!next) throw new Error("Invalid image redirect.");
    current = next;
  }
  throw new Error("Too many image redirects.");
}

/** Serves bounded, same-origin editorial images to the reader, map and export. */
export async function GET(request: NextRequest): Promise<Response> {
  const source = publicImageUrl(request.nextUrl.searchParams.get("src"));
  if (!source) return new Response("Invalid image source.", { status: 400 });
  try {
    const upstream = await fetchPublicImage(source);
    const contentType = upstream.headers.get("content-type")?.split(";", 1)[0] ?? "";
    const contentLength = Number(upstream.headers.get("content-length"));
    if (!upstream.ok || !contentType.startsWith("image/")
      || (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES)) {
      return new Response("Image is unavailable.", { status: 422 });
    }
    const bytes = await upstream.arrayBuffer();
    if (bytes.byteLength > MAX_IMAGE_BYTES) return new Response("Image is too large.", { status: 413 });
    return new Response(bytes, {
      headers: { "content-type": contentType, "cache-control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch {
    return new Response("Image is unavailable.", { status: 422 });
  }
}
