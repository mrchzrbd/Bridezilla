import { cached, fail, UA } from "@/lib/server";

/**
 * Title and picture for a link pasted on the inspiration wall.
 * Only well-known travel and social sites are fetched (no open proxy); TikTok and YouTube
 * answer through their official oEmbed endpoints, the rest through their Open Graph tags.
 */
const HOSTS = [
  "tiktok.com", "youtube.com", "youtu.be", "instagram.com", "pinterest.com", "pinterest.fr", "pin.it",
  "tripadvisor.com", "tripadvisor.fr", "booking.com", "airbnb.com", "airbnb.fr", "google.com", "maps.app.goo.gl",
  "getyourguide.com", "getyourguide.fr", "vimeo.com", "lonelyplanet.com", "routard.com", "cntraveler.com",
  "reddit.com", "expedia.com", "expedia.fr", "hotels.com", "mrandmrssmith.com", "tablethotels.com", "kayak.com", "kayak.fr",
];
const allowed = (h: string) => HOSTS.some((x) => h === x || h.endsWith(`.${x}`));

function meta(html: string, key: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${key}["']`, "i");
  const m = html.match(re);
  return m ? (m[1] ?? m[2]).replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"') : null;
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url") ?? "";
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return fail("bad url", 400);
  }
  if (u.protocol !== "https:") return fail("https only", 400);
  const host = u.hostname.replace(/^www\./, "");
  if (!allowed(host)) return cached({ title: null, image: null, site: host }, 86400);
  try {
    if (host.endsWith("tiktok.com") || host === "youtube.com" || host === "youtu.be" || host.endsWith(".youtube.com")) {
      const api = host.endsWith("tiktok.com") ? `https://www.tiktok.com/oembed?url=${encodeURIComponent(u.href)}` : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u.href)}`;
      const r = await fetch(api, { headers: { "User-Agent": UA }, next: { revalidate: 86400 * 7 } });
      if (r.ok) {
        const j = (await r.json()) as { title?: string; thumbnail_url?: string; author_name?: string };
        return cached({ title: j.title ?? null, image: j.thumbnail_url ?? null, author: j.author_name ?? null, site: host }, 86400 * 7);
      }
    }
    const r = await fetch(u.href, { headers: { "User-Agent": UA, Accept: "text/html" }, redirect: "follow", next: { revalidate: 86400 * 7 }, signal: AbortSignal.timeout(6000) });
    if (!allowed(new URL(r.url).hostname.replace(/^www\./, ""))) return cached({ title: null, image: null, site: host }, 86400);
    const html = (await r.text()).slice(0, 300_000);
    const title = meta(html, "og:title") ?? html.match(/<title[^>]*>([^<]+)/i)?.[1]?.trim() ?? null;
    const image = meta(html, "og:image");
    return cached({ title, image: image?.startsWith("https://") ? image : null, site: host, description: meta(html, "og:description") }, 86400 * 7);
  } catch {
    return cached({ title: null, image: null, site: host }, 3600);
  }
}
