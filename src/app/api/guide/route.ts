import { cached, fail } from "@/lib/server";
import { lead, sections, type Listing } from "@/lib/wikivoyage";
import { fillImages, listingsOf, loadPages } from "@/lib/guide";


const PRACTICAL = ["Understand", "Get in", "Get around", "Talk", "Stay safe", "Stay healthy", "Respect", "Connect", "Climate"];

/**
 * Live travel guide content from Wikivoyage (CC BY-SA).
 * ?pages=Positano,Amalfi  -> listings (see, do, eat, drink, buy, sleep) and intro text
 * &practical=1            -> practical sections instead of listings (for country pages)
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const pages = (sp.get("pages") ?? "").split(",").map((p) => p.trim()).filter(Boolean).slice(0, 4);
  if (!pages.length) return fail("pages is required", 400);
  const practical = sp.get("practical") === "1";
  const WEEK = 86400 * 7;
  try {
    const found = await loadPages(pages);
    if (!found.length) return fail("No guide pages found");
    if (practical) {
      const p = found[0];
      return cached(
        { source: "Wikivoyage", page: p.title, url: `https://en.wikivoyage.org/wiki/${encodeURIComponent(p.title)}`, intro: lead(p.wikitext), sections: sections(p.wikitext, PRACTICAL) },
        WEEK,
      );
    }
    const listings: Listing[] = listingsOf(found);
    await fillImages(listings);
    return cached(
      {
        source: "Wikivoyage",
        pages: found.map((p) => ({ title: p.title, url: `https://en.wikivoyage.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`, intro: lead(p.wikitext) })),
        listings,
      },
      WEEK,
    );
  } catch (e) {
    return fail(String(e));
  }
}
