import { cached, fail, UA } from "@/lib/server";
import { listingsOf, loadPages } from "@/lib/guide";

/**
 * The photo a hotel, restaurant or venue shows on its own website (Open Graph image).
 * Only websites that the Wikivoyage guide itself lists for that place are fetched, so this is not an open proxy.
 * ?pages=Ubud,Seminyak&name=Komaneka at Bisma
 */
function meta(html: string, key: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${key}["']`, "i");
  const m = html.match(re);
  return m ? (m[1] ?? m[2]).replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim() : null;
}

const privateHost = (h: string) => /^(localhost|.*\.local|.*\.internal)$/i.test(h) || /^[\d.]+$/.test(h) || h.includes(":");

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const pages = (sp.get("pages") ?? "").split(",").map((p) => p.trim()).filter(Boolean).slice(0, 4);
  const name = (sp.get("name") ?? "").trim();
  if (!pages.length || !name) return fail("pages and name are required", 400);
  const none = (s = 86400) => cached({ image: null }, s);
  try {
    const l = listingsOf(await loadPages(pages)).find((x) => x.name === name);
    if (!l?.url) return none();
    const u = new URL(l.url);
    if (!/^https?:$/.test(u.protocol) || privateHost(u.hostname)) return none();
    const r = await fetch(u.href, {
      headers: { "User-Agent": `Mozilla/5.0 (compatible; ${UA})`, Accept: "text/html" },
      redirect: "follow",
      next: { revalidate: 86400 * 7 },
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("html")) return none();
    const html = (await r.text()).slice(0, 400_000);
    let image = meta(html, "og:image") ?? meta(html, "og:image:url") ?? meta(html, "twitter:image");
    if (image && image.startsWith("//")) image = "https:" + image;
    if (image && image.startsWith("/")) image = new URL(image, r.url).href;
    if (image?.startsWith("http://")) image = image.replace("http://", "https://");
    // logos and favicons are not photos of the place
    if (!image || /logo|favicon|icon|sprite|placeholder/i.test(image)) return none();
    return cached({ image, title: meta(html, "og:title"), description: meta(html, "og:description"), site: new URL(r.url).hostname.replace(/^www\./, "") }, 86400 * 7);
  } catch {
    return none(3600);
  }
}
