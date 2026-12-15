import { cached, fail } from "@/lib/server";

export interface Video {
  id: string;
  title: string;
  channel: string;
  length?: string;
  views?: string;
  ago?: string;
}

const DAY = 86400;

/**
 * Videos about a place, to play inside the app.
 * With YOUTUBE_API_KEY set it uses the official YouTube Data API (free quota);
 * without it, it reads YouTube's own public search page.
 * ?q=Bali honeymoon
 */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  if (!q) return fail("q is required", 400);
  try {
    const key = process.env.YOUTUBE_API_KEY;
    const videos = key ? await viaApi(q, key) : await viaPage(q);
    return cached({ source: "YouTube", q, videos: videos.slice(0, 12) }, DAY);
  } catch (e) {
    return fail(String(e));
  }
}

async function viaApi(q: string, key: string): Promise<Video[]> {
  const u = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&videoEmbeddable=true&relevanceLanguage=en&q=${encodeURIComponent(q)}&key=${key}`;
  const r = await fetch(u, { next: { revalidate: DAY } });
  if (!r.ok) throw new Error(`YouTube API answered ${r.status}`);
  const j = (await r.json()) as { items: { id: { videoId: string }; snippet: { title: string; channelTitle: string; publishedAt: string } }[] };
  return j.items.map((it) => ({ id: it.id.videoId, title: decode(it.snippet.title), channel: it.snippet.channelTitle, ago: it.snippet.publishedAt.slice(0, 10) }));
}

async function viaPage(q: string): Promise<Video[]> {
  // sp=EgIQAQ%3D%3D keeps videos only (no shorts shelves, channels or playlists)
  const r = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%253D%253D&hl=en&gl=FR`, {
    headers: { "Accept-Language": "en-GB,en;q=0.8", "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", Cookie: "SOCS=CAI; CONSENT=YES+" },
    next: { revalidate: DAY },
  });
  if (!r.ok) throw new Error(`YouTube answered ${r.status}`);
  const html = await r.text();
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) throw new Error("No results in YouTube's page");
  const out: Video[] = [];
  const walk = (o: unknown) => {
    if (!o || typeof o !== "object" || out.length >= 16) return;
    if (Array.isArray(o)) return o.forEach(walk);
    const rec = o as Record<string, unknown>;
    const v = rec.videoRenderer as Record<string, any> | undefined;
    if (v?.videoId) {
      out.push({
        id: v.videoId,
        title: v.title?.runs?.map((x: { text: string }) => x.text).join("") ?? "",
        channel: v.ownerText?.runs?.[0]?.text ?? "",
        length: v.lengthText?.simpleText,
        views: v.shortViewCountText?.simpleText ?? v.viewCountText?.simpleText,
        ago: v.publishedTimeText?.simpleText,
      });
      return;
    }
    Object.values(rec).forEach(walk);
  };
  walk(JSON.parse(m[1]));
  // long compilations and live streams make poor previews
  return out.filter((v) => v.length && !/^\d+:\d+:\d+$/.test(v.length));
}

function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"');
}
