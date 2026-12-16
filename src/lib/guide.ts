import { getJson } from "@/lib/server";
import { destinationBullets, parseListings, type Listing } from "@/lib/wikivoyage";

interface Parse { parse?: { title: string; wikitext: string } }
const WEEK = 86400 * 7;

/** Wikivoyage pages (wikitext), cached a week. Missing pages come back as null. */
export async function loadPages(pages: string[]) {
  const results = await Promise.all(
    pages.map(async (page) => {
      try {
        const j = await getJson<Parse>(`https://en.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json&formatversion=2&redirects=1`, WEEK);
        return j.parse ?? null;
      } catch {
        return null;
      }
    }),
  );
  return results.filter((r): r is NonNullable<typeof r> => !!r);
}

/** All listings of some guide pages; country and region pages fall back to the places they recommend. */
export function listingsOf(found: { title: string; wikitext: string }[]): Listing[] {
  return found.flatMap((p) => {
    const own = parseListings(p.wikitext, p.title);
    return own.length >= 6 ? own : [...own, ...destinationBullets(p.wikitext, p.title)];
  });
}

/** Listings with a Wikidata item but no photo of their own borrow the item's main image (P18). */
export async function fillImages(listings: Listing[]) {
  const ids = [...new Set(listings.filter((l) => !l.image && l.wikidata).map((l) => l.wikidata!))].slice(0, 120);
  if (!ids.length) return;
  const q = `SELECT ?i ?img WHERE { VALUES ?i { ${ids.map((x) => "wd:" + x).join(" ")} } ?i wdt:P18 ?img }`;
  try {
    const j = await getJson<{ results: { bindings: { i: { value: string }; img: { value: string } }[] } }>(
      `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
      86400 * 7,
      { headers: { Accept: "application/sparql-results+json" } },
    );
    const img = new Map<string, string>();
    for (const b of j.results.bindings) {
      const id = b.i.value.split("/").pop()!;
      if (!img.has(id)) img.set(id, decodeURIComponent(b.img.value.split("/Special:FilePath/").pop() ?? "").replace(/_/g, " "));
    }
    for (const l of listings) if (!l.image && l.wikidata && img.get(l.wikidata)) l.image = img.get(l.wikidata);
  } catch {
    // photos are a bonus: the listings still go out without them
  }
}
