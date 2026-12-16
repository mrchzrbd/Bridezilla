import { getJson } from "@/lib/server";

/**
 * Live hotels from Tripadvisor through Xotelo's free API (no key):
 *  - list:    hotels of a Tripadvisor location, with photo, rating, review count, type and position
 *  - rates:   tonight-by-tonight prices on Booking.com, Trip.com, Agoda, Vio… for given dates
 *  - heatmap: which check-in days are cheap, average or expensive for a hotel
 * The Tripadvisor location of a Wikivoyage page comes from Wikidata (P3134, "TripAdvisor ID").
 */

const XO = "https://data.xotelo.com/api";
const DAY = 86400;

export interface Hotel {
  key: string;
  name: string;
  type: string;
  url: string;
  rating: number | null;
  reviews: number;
  lat: number;
  lon: number;
  image: string | null;
  labels: string[];
  area: string;
}

export interface Area {
  page: string;
  geo: string | null;
  total: number;
  hotels: Hotel[];
}

interface XoList {
  error: unknown;
  result?: {
    total_count: number;
    list: {
      name: string;
      key: string;
      accommodation_type?: string;
      url: string;
      review_summary?: { rating?: number; count?: number };
      geo?: { latitude: number; longitude: number };
      image?: string;
      merchandising_labels?: string[];
    }[];
  };
}

interface Sparql { results: { bindings: Record<string, { value: string }>[] } }

function km(a: number, b: number, c: number, d: number) {
  const r = Math.PI / 180;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(x));
}

async function sparql(q: string) {
  const j = await getJson<Sparql>(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, DAY * 30, {
    headers: { Accept: "application/sparql-results+json" },
  });
  return j.results.bindings;
}

const asGeo = (v: string) => (/^\d+$/.test(v) ? `g${v}` : /^g\d+$/.test(v) ? v : null);

interface Candidate { geo: string; exact: boolean }

/** Tripadvisor country IDs Wikidata lacks (checked by hand on Tripadvisor). */
const COUNTRY_GEO: Record<string, string> = { CN: "g294211" };

/** Tripadvisor locations for one Wikivoyage page: its own ID first, then its parents', then well-known places nearby. */
async function candidates(page: string, fallback: [number, number]): Promise<{ list: Candidate[]; at: [number, number] }> {
  const title = page.replace(/"/g, "");
  // the page's own ID first, in a light query (walking up the parents can time out on big cities)
  const page_ = `?a schema:about ?i ; schema:isPartOf <https://en.wikivoyage.org/> ; schema:name "${title}"@en .`;
  const [ownRows, upRows] = await Promise.all([
    sparql(`SELECT ?own ?c WHERE { ${page_} OPTIONAL { ?i wdt:P3134 ?own } OPTIONAL { ?i wdt:P625 ?c } } LIMIT 10`).catch(() => []),
    sparql(`SELECT ?up WHERE { ${page_} ?i wdt:P131+ ?p . ?p wdt:P3134 ?up } LIMIT 10`).catch(() => []),
  ]);
  // last resort: the whole country, whose top hotels name their town's ID in their URLs
  const countryRows = await sparql(`SELECT ?up ?iso WHERE { ${page_} ?i wdt:P17 ?co . ?co wdt:P297 ?iso . OPTIONAL { ?co wdt:P3134 ?up } } LIMIT 3`).catch(() => []);
  const countryGeo = countryRows.map((r) => r.up?.value ?? COUNTRY_GEO[r.iso?.value ?? ""]).filter(Boolean);
  const rows = [...ownRows, ...upRows];
  const list: Candidate[] = [];
  let at = fallback;
  for (const r of rows) {
    const m = r.c?.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
    if (m) at = [Number(m[2]), Number(m[1])];
  }
  const add = (v: string | undefined, exact: boolean) => {
    const g = v ? asGeo(v) : null;
    if (g && !list.some((c) => c.geo === g)) list.push({ geo: g, exact });
  };
  rows.forEach((r) => add(r.own?.value, true));
  // nearby places that are well known (many Wikipedia languages), never single hotels
  const near = await sparql(`SELECT ?ta ?sl WHERE {
    SERVICE wikibase:around { ?i wdt:P625 ?c . bd:serviceParam wikibase:center "Point(${at[1]} ${at[0]})"^^geo:wktLiteral . bd:serviceParam wikibase:radius "25" . }
    ?i wdt:P3134 ?ta ; wikibase:sitelinks ?sl . FILTER(?sl > 4)
    FILTER(REGEX(STR(?ta), "^g?[0-9]+$"))
  } ORDER BY DESC(?sl) LIMIT 4`).catch(() => []);
  near.forEach((r) => add(r.ta?.value, false));
  rows.forEach((r) => add(r.up?.value, false));
  const out = list.slice(0, 6);
  for (const v of countryGeo) { const g = asGeo(v); if (g && !out.some((c) => c.geo === g)) out.push({ geo: g, exact: false }); }
  return { list: out, at };
}

const big = (u?: string) => (u ? u.replace(/\?.*$/, "") : null);

async function listOf(geo: string, limit = 40) {
  const j = await getJson<XoList>(`${XO}/list?location_key=${geo}&limit=${limit}&offset=0`, DAY);
  return j.result ?? null;
}

const geoInUrl = (u: string) => u.match(/-g(\d+)-d\d+/)?.[1] ?? null;

function toHotels(r: NonNullable<Awaited<ReturnType<typeof listOf>>>, page: string): Hotel[] {
  return r.list
    .filter((h) => h.geo && h.name)
    .map((h) => ({
      key: h.key,
      name: h.name,
      type: h.accommodation_type ?? "Hotel",
      url: h.url,
      rating: h.review_summary?.rating ?? null,
      reviews: h.review_summary?.count ?? 0,
      lat: h.geo!.latitude,
      lon: h.geo!.longitude,
      image: big(h.image),
      labels: h.merchandising_labels ?? [],
      area: page,
    }));
}

/**
 * Hotels for one area. The page's own Tripadvisor ID is trusted. Otherwise a wider area is listed,
 * the hotels that really sit within 10 km tell us the town's own Tripadvisor ID (it is in their URLs),
 * and that town is listed instead, so Ubud never shows Sanur.
 */
export async function areaHotels(page: string, fallback: [number, number]): Promise<Area> {
  const { list, at } = await candidates(page, fallback);
  const dist = (h: Hotel) => km(at[0], at[1], h.lat, h.lon);
  for (const c of list) {
    try {
      const r = await listOf(c.geo, c.exact ? 40 : 100);
      if (!r?.list?.length) continue;
      const hotels = toHotels(r, page);
      if (c.exact) return { page, geo: c.geo, total: r.total_count, hotels: hotels.slice(0, 40) };
      const near = hotels.filter((h) => dist(h) < 10);
      if (!near.length) continue;
      const count = new Map<string, number>();
      near.forEach((h) => { const g = geoInUrl(h.url); if (g) count.set(g, (count.get(g) ?? 0) + 1); });
      const town = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (town && `g${town}` !== c.geo) {
        const t = await listOf(`g${town}`, 40);
        const th = t ? toHotels(t, page).filter((h) => dist(h) < 25) : [];
        if (th.length >= 4) return { page, geo: `g${town}`, total: t!.total_count, hotels: th };
      }
      if (near.length >= 4) return { page, geo: c.geo, total: near.length, hotels: near };
    } catch {
      /* try the next candidate */
    }
  }
  return { page, geo: null, total: 0, hotels: [] };
}

export interface Rate { code: string; name: string; rate: number; tax: number | null }

export async function ratesOf(key: string, chkIn: string, chkOut: string) {
  const j = await getJson<{ result?: { rates?: Rate[]; currency?: string } }>(
    `${XO}/rates?hotel_key=${encodeURIComponent(key)}&chk_in=${chkIn}&chk_out=${chkOut}&currency=EUR`,
    3600 * 6,
  );
  return (j.result?.rates ?? []).filter((r) => r.rate > 0);
}

export async function heatmapOf(key: string, chkOut: string) {
  const j = await getJson<{ result?: { heatmap?: { average_price_days: string[]; cheap_price_days: string[]; high_price_days: string[] } } }>(
    `${XO}/heatmap?hotel_key=${encodeURIComponent(key)}&chk_out=${chkOut}`,
    DAY,
  );
  const h = j.result?.heatmap;
  return h ? { cheap: h.cheap_price_days, average: h.average_price_days, high: h.high_price_days } : null;
}

/** Hotel keys look like g297701-d307574. */
export const validKey = (k: string | null) => !!k && /^g\d+-d\d+$/.test(k);
export const validDate = (d: string | null) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d);
