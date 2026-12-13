import { cached, fail, getJson } from "@/lib/server";

interface Summary {
  title: string;
  extract: string;
  thumbnail?: { source: string; width: number; height: number };
  originalimage?: { source: string; width: number; height: number };
  content_urls?: { desktop: { page: string } };
}
interface Pic { src: string; thumb: string; credit: string; link: string; alt: string }

const UNSPLASH = process.env.UNSPLASH_ACCESS_KEY;
const UTM = "utm_source=honeymoon_hq&utm_medium=referral";

function wikiSized(s: Summary) {
  if (s.originalimage && s.originalimage.width <= 1600) return s.originalimage.source;
  if (s.thumbnail && /\/\d+px-/.test(s.thumbnail.source)) return s.thumbnail.source.replace(/\/\d+px-/, "/1400px-");
  return s.originalimage?.source ?? s.thumbnail?.source ?? null;
}

async function frTitle(title: string) {
  const q = await getJson<{ query: { pages: Record<string, { langlinks?: { "*": string }[] }> } }>(
    `https://en.wikipedia.org/w/api.php?action=query&format=json&prop=langlinks&lllang=fr&redirects=1&titles=${encodeURIComponent(title)}`,
    86400 * 7,
  );
  const page = Object.values(q.query.pages)[0];
  return page?.langlinks?.[0]?.["*"] ?? null;
}

async function unsplash(query: string, n: number): Promise<Pic[]> {
  if (!UNSPLASH) return [];
  const r = await getJson<{ results: { urls: { regular: string; small: string }; alt_description: string | null; user: { name: string; links: { html: string } }; links: { html: string } }[] }>(
    `https://api.unsplash.com/search/photos?per_page=${n}&orientation=landscape&content_filter=high&query=${encodeURIComponent(query)}&client_id=${UNSPLASH}`,
    86400 * 3,
  );
  return r.results.map((p) => ({
    src: p.urls.regular,
    thumb: p.urls.small,
    alt: p.alt_description ?? query,
    credit: `${p.user.name} / Unsplash`,
    link: `${p.user.links.html}?${UTM}`,
  }));
}

async function commons(title: string, n: number): Promise<Pic[]> {
  const r = await getJson<{ items: { type: string; title: string; srcset?: { src: string; scale: string }[]; caption?: { text: string } }[] }>(
    `https://en.wikipedia.org/api/rest_v1/page/media-list/${encodeURIComponent(title.replace(/ /g, "_"))}`,
    86400 * 7,
  );
  return r.items
    .filter((i) => i.type === "image" && i.srcset?.length && !/\.(svg|gif)$/i.test(i.title) && !/(map|flag|logo|locator|coat_of_arms|icon)/i.test(i.title))
    .slice(0, n)
    .map((i) => {
      const src = "https:" + i.srcset![i.srcset!.length - 1].src;
      return { src: src.replace(/\/\d+px-/, "/1200px-"), thumb: src.replace(/\/\d+px-/, "/500px-"), alt: i.caption?.text ?? title, credit: "Wikimedia Commons", link: `https://commons.wikimedia.org/wiki/${encodeURIComponent(i.title)}` };
    });
}

/**
 * Photo, gallery and short summary for a place.
 * ?title=<Wikipedia page>&q=<photo search>&lang=en|fr&n=<gallery size>
 * Unsplash first (when a key is set), Wikipedia and Wikimedia Commons otherwise.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const title = sp.get("title");
  const q = sp.get("q") ?? title ?? "";
  const lang = sp.get("lang") === "fr" ? "fr" : "en";
  const n = Math.min(12, Number(sp.get("n") ?? 0) || 0);
  if (!title || title.length > 120) return fail("title is required", 400);
  try {
    const en = await getJson<Summary>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, 86400 * 7);
    let extract = en.extract;
    let page = en.content_urls?.desktop.page;
    if (lang === "fr") {
      try {
        const t = await frTitle(en.title);
        if (t) {
          const fr = await getJson<Summary>(`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, "_"))}`, 86400 * 7);
          extract = fr.extract;
          page = fr.content_urls?.desktop.page;
        }
      } catch {
        /* keep English */
      }
    }
    let gallery: Pic[] = [];
    if (n) {
      gallery = await unsplash(q, n).catch(() => []);
      if (gallery.length < n) gallery = [...gallery, ...(await commons(title, n - gallery.length).catch(() => []))];
    }
    const wiki = wikiSized(en);
    const hero: Pic | null = gallery[0] ?? (wiki ? { src: wiki, thumb: wiki, alt: en.title, credit: "Wikipedia / Wikimedia Commons", link: page ?? "" } : null);
    return cached({ title: en.title, extract, page, src: hero?.src ?? null, credit: hero?.credit, creditLink: hero?.link, gallery }, 86400 * 3);
  } catch (e) {
    return fail(String(e));
  }
}
