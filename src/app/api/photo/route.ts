import { cached, fail, getJson } from "@/lib/server";

interface S {
  title: string;
  extract: string;
  thumbnail?: { source: string; width: number; height: number };
  originalimage?: { source: string; width: number; height: number };
  content_urls?: { desktop: { page: string } };
}

/** Photo and short summary from Wikipedia. */
export async function GET(req: Request) {
  const title = new URL(req.url).searchParams.get("title");
  if (!title || title.length > 120) return fail("title is required", 400);
  try {
    const s = await getJson<S>(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      86400 * 7,
    );
    // a 1200px rendition when the original is large, otherwise the original
    let src: string | null = null;
    if (s.originalimage && s.originalimage.width <= 1600) src = s.originalimage.source;
    else if (s.thumbnail && /\/\d+px-/.test(s.thumbnail.source)) src = s.thumbnail.source.replace(/\/\d+px-/, "/1200px-");
    else src = s.originalimage?.source ?? s.thumbnail?.source ?? null;
    return cached(
      { title: s.title, extract: s.extract, src, credit: "Wikipedia / Wikimedia Commons", page: s.content_urls?.desktop.page },
      86400 * 7,
    );
  } catch (e) {
    return fail(String(e));
  }
}
