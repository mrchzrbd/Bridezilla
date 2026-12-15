import { cached, fail, getJson } from "@/lib/server";
import { destinationBullets, lead, parseListings, sections, type Listing } from "@/lib/wikivoyage";

interface Parse { parse?: { title: string; wikitext: string } }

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
    const results = await Promise.all(
      pages.map(async (page) => {
        try {
          const j = await getJson<Parse>(
            `https://en.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(page)}&prop=wikitext&format=json&formatversion=2&redirects=1`,
            WEEK,
          );
          return j.parse ?? null;
        } catch {
          return null;
        }
      }),
    );
    const found = results.filter((r): r is NonNullable<typeof r> => !!r);
    if (!found.length) return fail("No guide pages found");
    if (practical) {
      const p = found[0];
      return cached(
        { source: "Wikivoyage", page: p.title, url: `https://en.wikivoyage.org/wiki/${encodeURIComponent(p.title)}`, intro: lead(p.wikitext), sections: sections(p.wikitext, PRACTICAL) },
        WEEK,
      );
    }
    const listings: Listing[] = found.flatMap((p) => {
      const own = parseListings(p.wikitext, p.title);
      // country and region pages: fall back to the places they recommend
      return own.length >= 6 ? own : [...own, ...destinationBullets(p.wikitext, p.title)];
    });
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

/** Listings with a Wikidata item but no photo of their own borrow the item's main image (P18). */
async function fillImages(listings: Listing[]) {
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
