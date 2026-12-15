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
