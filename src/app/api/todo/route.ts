import { cached, fail, getJson, placeFromQuery, UA } from "@/lib/server";
import { fillImages, listingsOf, loadPages } from "@/lib/guide";
import type { Listing } from "@/lib/wikivoyage";

export const maxDuration = 40;

/**
 * Everything to see, do, eat and drink around a place, from three open sources:
 *  - Wikivoyage listings (see, do, eat, drink, buy), with their own descriptions and price bands
 *  - Wikidata: the famous sights nearby that have a photo, ranked by how many Wikipedias cover them
 *  - OpenStreetMap: restaurants, cafés, bars with cuisine, hours and website
 * ?dest=bali
 */

export interface Sight {
  id: string;
  name: { en: string; fr: string };
  desc: { en: string; fr: string };
  image: string | null;
  lat: number;
  lon: number;
  /** number of Wikipedia/Wikivoyage sites covering it: a fair "how famous" measure */
  fame: number;
  types: string[];
  wiki: string | null;
  page: string;
}

export interface Spot {
  id: string;
  kind: "restaurant" | "cafe" | "bar" | "nightclub" | "icecream" | "market";
  name: string;
  lat: number;
  lon: number;
  cuisine?: string;
  hours?: string;
  website?: string;
  phone?: string;
  outdoor?: boolean;
  veggie?: boolean;
  wikidata?: string;
  page: string;
}

const MIRRORS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const DAY = 86400;

/** Centre of a guide page: the median of its listings' positions. */
function centreOf(listings: Listing[], page: string): [number, number] | null {
  const pts = listings.filter((l) => l.page === page && l.lat != null && l.lon != null);
  if (pts.length < 3) return null;
  const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  return [med(pts.map((p) => p.lat!)), med(pts.map((p) => p.lon!))];
}

const SKIP_TYPE = /human settlement|village|city|town|municipal|district|regency|province|administrative|kelurahan|desa|subdistrict|hotel|resort|airport|school|university|hospital|company|business|station|road|street|highway|bus |restaurant|shop|bank|embassy|consulate|office|building complex|residential|apartment|stadium|cemetery|prison|organization|island group|archipelago|country|state|region|county|neighborhood|quarter|census|electoral|parish$|diocese|ward|kecamatan|capital|stadium|commune|comune|frazione|locality|hamlet|suburb|barangay|arrondissement|department|prefecture|metropolis|big city|port city|territor|enclave|town rights/i;

async function famous(centre: [number, number], page: string, radius: number): Promise<Sight[]> {
  const q = `SELECT ?i (SAMPLE(?img) AS ?pic) (SAMPLE(?coord) AS ?c) (MAX(?links) AS ?n) (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?types)
    (SAMPLE(?len) AS ?en) (SAMPLE(?lfr) AS ?fr) (SAMPLE(?den) AS ?de) (SAMPLE(?dfr) AS ?df) (SAMPLE(?wp) AS ?wiki) WHERE {
    SERVICE wikibase:around { ?i wdt:P625 ?coord . bd:serviceParam wikibase:center "Point(${centre[1]} ${centre[0]})"^^geo:wktLiteral ; wikibase:radius "${radius}" . }
    ?i wdt:P18 ?img ; wikibase:sitelinks ?links . FILTER(?links >= 3)
    ?i wdt:P31 ?t . ?t rdfs:label ?tl FILTER(LANG(?tl) = "en")
    OPTIONAL { ?i rdfs:label ?len FILTER(LANG(?len) = "en") }
    OPTIONAL { ?i rdfs:label ?lfr FILTER(LANG(?lfr) = "fr") }
    OPTIONAL { ?i schema:description ?den FILTER(LANG(?den) = "en") }
    OPTIONAL { ?i schema:description ?dfr FILTER(LANG(?dfr) = "fr") }
    OPTIONAL { ?wp schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> }
  } GROUP BY ?i ORDER BY DESC(?n) LIMIT 90`;
  const j = await getJson<{ results: { bindings: Record<string, { value: string }>[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
    DAY * 7,
    { headers: { Accept: "application/sparql-results+json" } },
  );
  const out: Sight[] = [];
  for (const b of j.results.bindings) {
    const types = (b.types?.value ?? "").split("|").filter(Boolean);
    if (!types.length || types.every((t) => SKIP_TYPE.test(t))) continue;
    const m = b.c?.value.match(/Point\(([-\d.eE]+) ([-\d.eE]+)\)/);
    if (!m) continue;
    const en = b.en?.value ?? b.fr?.value;
    if (!en || /^Q\d+$/.test(en)) continue;
    out.push({
      id: b.i.value.split("/").pop()!,
      name: { en, fr: b.fr?.value ?? en },
      desc: { en: b.de?.value ?? "", fr: b.df?.value ?? b.de?.value ?? "" },
      image: b.pic ? decodeURIComponent(b.pic.value.split("/Special:FilePath/").pop() ?? "").replace(/_/g, " ") : null,
      lat: Number(m[2]),
      lon: Number(m[1]),
      fame: Number(b.n?.value ?? 0),
      types: types.filter((t) => !SKIP_TYPE.test(t)).slice(0, 3),
      wiki: b.wiki?.value ?? null,
      page,
    });
  }
  return out;
}

async function spots(centre: [number, number], page: string): Promise<Spot[]> {
  const [lat, lon] = centre;
  const q = `[out:json][timeout:14];(
    nwr["amenity"~"^(restaurant|cafe|bar|pub|nightclub|ice_cream|marketplace)$"]["name"](around:2500,${lat},${lon});
  );out center tags 400;`;
  type El = { id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };
  // ask every mirror at once and take the first good answer: one slow mirror no longer stalls the page
  const one = async (m: string) => {
    const r = await fetch(m, {
      method: "POST",
      body: "data=" + encodeURIComponent(q),
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
      next: { revalidate: DAY * 3 },
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { elements?: El[] };
    if (!Array.isArray(j.elements)) throw new Error("bad answer");
    return j.elements;
  };
  let els: El[];
  try {
    els = await Promise.any(MIRRORS.map(one));
  } catch {
    return [];
  }
  const kindOf = (a: string): Spot["kind"] => (a === "pub" ? "bar" : a === "ice_cream" ? "icecream" : a === "marketplace" ? "market" : (a as Spot["kind"]));
  return els
    .filter((e) => e.tags?.name && (e.lat ?? e.center?.lat) != null)
    .map((e) => {
      const t = e.tags!;
      return {
        id: `${e.type}/${e.id}`,
        kind: kindOf(t.amenity),
        name: t["name:en"] && /[^\x00-\x7F]/.test(t.name) ? t["name:en"] : t.name,
        lat: e.lat ?? e.center!.lat,
        lon: e.lon ?? e.center!.lon,
        cuisine: t.cuisine?.replace(/_/g, " ").replace(/;/g, ", "),
        hours: t.opening_hours,
        website: t.website ?? t["contact:website"],
        phone: t.phone ?? t["contact:phone"],
        outdoor: t.outdoor_seating === "yes" || undefined,
        veggie: /yes|only/.test(t["diet:vegetarian"] ?? t["diet:vegan"] ?? "") || undefined,
        wikidata: t.wikidata,
        page,
      };
    });
}

export async function GET(req: Request) {
  const d = await placeFromQuery(new URL(req.url).searchParams);
  if (!d) return fail("unknown place", 400);
  try {
    const found = await loadPages(d.pages.slice(0, 4));
    const listings = listingsOf(found).filter((l) => l.kind !== "sleep");
    const centres = found
      .map((p, i) => ({ page: p.title, c: centreOf(listings, p.title) ?? (d.pts?.[d.pages.indexOf(p.title)] ?? (i === 0 ? d.home : null)) }))
      .filter((x): x is { page: string; c: [number, number] } => !!x.c);
    // photos, famous sights and food spots load side by side
    const [, sightLists, spotLists] = await Promise.all([
      fillImages(listings),
      Promise.all(centres.map((x) => famous(x.c, x.page, 18).catch(() => [] as Sight[]))),
      Promise.all(centres.slice(0, 3).map((x) => spots(x.c, x.page))),
    ]);
    const seen = new Set<string>();
    const sights = sightLists.flat().filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true))).sort((a, b) => b.fame - a.fame);
    // places that are both: the guide's text wins, Wikidata gives the photo and the fame
    for (const l of listings) {
      const s = sights.find((x) => (l.wikidata && x.id === l.wikidata) || x.name.en.toLowerCase() === l.name.toLowerCase());
      if (s) { if (!l.image && s.image) l.image = s.image; (l as Listing & { fame?: number }).fame = s.fame; }
    }
    return cached(
      {
        source: ["Wikivoyage", "Wikidata", "OpenStreetMap"],
        pages: centres.map((x) => ({ page: x.page, lat: x.c[0], lon: x.c[1] })),
        listings,
        sights,
        spots: spotLists.flat(),
        at: new Date().toISOString(),
      },
      DAY * 2,
    );
  } catch (e) {
    return fail(String(e));
  }
}
