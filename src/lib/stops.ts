import { getJson, UA } from "./server";

/**
 * A "stop" is any place on Earth that has a Wikivoyage guide: a city, an island, a region or a park.
 * The couple combine stops into a trip. Everything about a stop is read live from open data:
 *  - Wikivoyage (search, guide page), Wikidata (position, country, currency, photo, airports),
 *  - Open-Meteo (two recent years of daily weather -> monthly climate, and the time zone).
 */

const DAY = 86400;
const SPARQL = "https://query.wikidata.org/sparql?format=json&query=";
const sparqlHeaders = { headers: { Accept: "application/sparql-results+json" } };

export interface StopHit {
  qid: string;
  title: string; // Wikivoyage page title
  lat: number;
  lon: number;
  country: string | null;
  cc: string | null;
  image: string | null; // Commons file name
  kind: string | null; // e.g. "city", "island"
}

export interface StopClimate { hi: number[]; lo: number[]; rain: number[]; rainDays: number[]; sun: number[] }

export interface StopProfile extends StopHit {
  name: { en: string; fr: string };
  countryName: { en: string; fr: string };
  currency: string | null;
  wiki: string | null; // English Wikipedia title
  population: number | null;
  /** hours ahead of UTC (in July) */
  utc: number;
  coastal: boolean;
  elevation: number | null;
  airports: { iata: string; name: string; lat: number; lon: number; km: number; links: number }[];
  climate: StopClimate | null;
}

type Row = Record<string, { value: string } | undefined>;
const point = (v?: string) => {
  const m = v?.match(/Point\(([-\d.eE]+) ([-\d.eE]+)\)/);
  return m ? { lat: Number(m[2]), lon: Number(m[1]) } : null;
};
const file = (v?: string) => (v ? decodeURIComponent(v.split("/Special:FilePath/").pop() ?? "").replace(/_/g, " ") : null);

/* ------------------------------------------------------------------ search */

/** Wikivoyage pages matching the text, that are places (they have coordinates), with their country. */
/** Countries France advises against travelling to (France Diplomatie red zones, whole or most of the country). */
const AVOID = new Set(["KP", "SY", "AF", "YE", "LY", "SO", "SS", "SD", "IQ", "IR", "RU", "UA", "BY", "ML", "NE", "BF", "CF", "HT", "VE", "MM", "PS"]);
const NOT_A_STOP = /airport|railway station|metro station|bus station|hotel|airline|company|museum|stadium|ship/;

export async function searchStops(q: string): Promise<{ hits: StopHit[]; partial: boolean }> {
  const api =
    "https://en.wikivoyage.org/w/api.php?action=query&format=json&formatversion=2&origin=*" +
    `&generator=search&gsrnamespace=0&gsrlimit=12&gsrsearch=${encodeURIComponent(q)}` +
    "&prop=coordinates|pageprops&ppprop=wikibase_item&colimit=12";
  const j = await getJson<{ query?: { pages: { title: string; index: number; coordinates?: { lat: number; lon: number }[]; pageprops?: { wikibase_item?: string } }[] } }>(api, DAY * 7);
  const pages = (j.query?.pages ?? [])
    .filter((p) => p.coordinates?.length && p.pageprops?.wikibase_item && !/\b(phrasebook|itinerary|travel topic)\b/i.test(p.title) && !p.title.includes("/"))
    .sort((a, b) => a.index - b.index);
  if (!pages.length) return { hits: [], partial: false };
  const ids = pages.map((p) => p.pageprops!.wikibase_item!);
  let partial = false;
  const meta = await wdMeta(ids)
    .catch(() => wdMeta(ids))
    .catch(() => {
      partial = true;
      return new Map<string, { country: string | null; cc: string | null; image: string | null; kind: string | null; links: number }>();
    });
  const hits = pages
    .map((p) => {
      const m = meta.get(p.pageprops!.wikibase_item!);
      return { qid: p.pageprops!.wikibase_item!, title: p.title, lat: p.coordinates![0].lat, lon: p.coordinates![0].lon, country: m?.country ?? null, cc: m?.cc ?? null, image: m?.image ?? null, kind: m?.kind ?? null, raw: m?.kind ?? "" };
    })
    .filter((h) => !NOT_A_STOP.test(h.raw.toLowerCase()) && !/\b(airport|station)\b/i.test(h.title))
    .map(({ raw, ...h }) => ({ ...h, kind: raw ? pickKind(raw.split("|")) : null }));
  return { hits, partial };
}

async function wdMeta(ids: string[]) {
  const q = `SELECT ?i (SAMPLE(?cl) AS ?country) (SAMPLE(?iso) AS ?cc) (SAMPLE(?img) AS ?pic) (GROUP_CONCAT(DISTINCT ?kl; separator="|") AS ?kind) (MAX(?n) AS ?links) WHERE {
    VALUES ?i { ${ids.map((x) => `wd:${x}`).join(" ")} }
    OPTIONAL { ?i wdt:P17 ?c . ?c wdt:P297 ?iso . ?c rdfs:label ?cl FILTER(LANG(?cl) = "en") }
    OPTIONAL { ?i wdt:P18 ?img }
    OPTIONAL { ?i wdt:P31 ?k . ?k rdfs:label ?kl FILTER(LANG(?kl) = "en") }
    OPTIONAL { ?i wikibase:sitelinks ?n }
  } GROUP BY ?i`;
  const j = await getJson<{ results: { bindings: Row[] } }>(SPARQL + encodeURIComponent(q), DAY * 7, sparqlHeaders);
  const out = new Map<string, { country: string | null; cc: string | null; image: string | null; kind: string | null; links: number }>();
  for (const b of j.results.bindings) {
    out.set(b.i!.value.split("/").pop()!, { country: b.country?.value ?? null, cc: b.cc?.value ?? null, image: file(b.pic?.value), kind: b.kind?.value ?? null, links: Number(b.links?.value ?? 0) });
  }
  return out;
}

/* ----------------------------------------------------------------- profile */

/** Everything the app needs about one stop. `title` is the Wikivoyage page. */
export async function stopProfile(title: string): Promise<StopProfile | null> {
  const api =
    "https://en.wikivoyage.org/w/api.php?action=query&format=json&formatversion=2&redirects=1" +
    `&titles=${encodeURIComponent(title)}&prop=coordinates|pageprops&ppprop=wikibase_item`;
  const j = await getJson<{ query?: { pages: { title: string; missing?: boolean; coordinates?: { lat: number; lon: number }[]; pageprops?: { wikibase_item?: string } }[] } }>(api, DAY * 7);
  const p = j.query?.pages?.[0];
  if (!p || p.missing || !p.pageprops?.wikibase_item) return null;
  const qid = p.pageprops.wikibase_item;

  const q = `SELECT ?en ?fr ?coord ?iso ?cen ?cfr ?cur ?img ?wp ?pop ?elev ?kl WHERE {
    BIND(wd:${qid} AS ?i)
    OPTIONAL { ?i rdfs:label ?en FILTER(LANG(?en) = "en") }
    OPTIONAL { ?i rdfs:label ?fr FILTER(LANG(?fr) = "fr") }
    OPTIONAL { ?i wdt:P625 ?coord }
    OPTIONAL { ?i wdt:P17 ?c . ?c wdt:P297 ?iso .
      OPTIONAL { ?c rdfs:label ?cen FILTER(LANG(?cen) = "en") }
      OPTIONAL { ?c rdfs:label ?cfr FILTER(LANG(?cfr) = "fr") }
      OPTIONAL { ?c wdt:P38 ?money . ?money wdt:P498 ?cur } }
    OPTIONAL { ?i wdt:P18 ?img }
    OPTIONAL { ?wp schema:about ?i ; schema:isPartOf <https://en.wikipedia.org/> }
    OPTIONAL { ?i wdt:P1082 ?pop }
    OPTIONAL { ?i wdt:P2044 ?elev }
    OPTIONAL { ?i wdt:P31 ?k . ?k rdfs:label ?kl FILTER(LANG(?kl) = "en") }
  } LIMIT 20`;
  const w = await getJson<{ results: { bindings: Row[] } }>(SPARQL + encodeURIComponent(q), DAY * 7, sparqlHeaders);
  const rows = w.results.bindings;
  const first = (k: string) => rows.find((r) => r[k])?.[k]?.value;
  const pos = point(first("coord")) ?? (p.coordinates?.[0] ? { lat: p.coordinates[0].lat, lon: p.coordinates[0].lon } : null);
  if (!pos) return null;
  const en = first("en") ?? p.title;
  const wiki = first("wp");

  const [airports, met] = await Promise.all([nearAirports(pos.lat, pos.lon).catch(() => []), climateAt(pos.lat, pos.lon).catch(() => null)]);
  const kinds = rows.map((r) => r.kl?.value).filter(Boolean) as string[];
  return {
    qid,
    title: p.title,
    lat: pos.lat,
    lon: pos.lon,
    name: { en: p.title.replace(/ \(.*\)$/, ""), fr: first("fr") ?? en },
    country: first("cen") ?? null,
    countryName: { en: first("cen") ?? "", fr: first("cfr") ?? first("cen") ?? "" },
    cc: first("iso") ?? null,
    currency: first("cur") ?? null,
    image: file(first("img")),
    wiki: wiki ? decodeURIComponent(wiki.split("/wiki/")[1] ?? "").replace(/_/g, " ") : null,
    population: first("pop") ? Math.round(Number(first("pop"))) : null,
    elevation: first("elev") ? Math.round(Number(first("elev"))) : null,
    kind: pickKind(kinds),
    coastal: false, // filled by the caller from the sea temperature when known
    utc: met?.utc ?? Math.round(pos.lon / 15),
    airports,
    climate: met?.climate ?? null,
  };
}

function pickKind(kinds: string[]) {
  const k = kinds.join("|").toLowerCase();
  if (/island|atoll|archipelago/.test(k)) return "island";
  if (/national park|nature reserve|protected area|park/.test(k)) return "park";
  if (/mountain|ski|valley|massif/.test(k)) return "mountain";
  if (/beach|coast|bay/.test(k)) return "beach";
  if (/big city|metropolis|capital|million city|megacity/.test(k)) return "big city";
  if (/city|town|municipality|commune|comune/.test(k)) return "city";
  if (/region|province|state|prefecture|department|county/.test(k)) return "region";
  return kinds[0]?.toLowerCase() ?? null;
}

/** Airports with an IATA code within 150 km, busiest first (by how many Wikipedias cover them). */
async function nearAirports(lat: number, lon: number) {
  const q = `SELECT ?a ?iata ?label ?coord ?n WHERE {
    SERVICE wikibase:around { ?a wdt:P625 ?coord . bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral ; wikibase:radius "150" . }
    ?a wdt:P238 ?iata ; wdt:P31/wdt:P279* wd:Q1248784 ; wikibase:sitelinks ?n .
    FILTER NOT EXISTS { ?a wdt:P576 ?closed }
    OPTIONAL { ?a rdfs:label ?label FILTER(LANG(?label) = "en") }
  } ORDER BY DESC(?n) LIMIT 6`;
  const j = await getJson<{ results: { bindings: Row[] } }>(SPARQL + encodeURIComponent(q), DAY * 30, sparqlHeaders);
  const seen = new Set<string>();
  const out: StopProfile["airports"] = [];
  for (const b of j.results.bindings) {
    const iata = b.iata?.value;
    const c = point(b.coord?.value);
    if (!iata || !c || seen.has(iata) || !/^[A-Z]{3}$/.test(iata)) continue;
    seen.add(iata);
    out.push({ iata, name: b.label?.value ?? iata, lat: c.lat, lon: c.lon, km: Math.round(km(lat, lon, c.lat, c.lon)), links: Number(b.n?.value ?? 0) });
  }
  // the biggest airport first, unless a big one is much closer
  return out.sort((a, b) => b.links - a.links - (a.km - b.km) / 8).slice(0, 4);
}

interface Archive {
  utc_offset_seconds: number;
  daily: { time: string[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[]; precipitation_sum: (number | null)[]; sunshine_duration: (number | null)[] };
}

/** Two recent full years of daily observations from Open-Meteo, folded into months. */
export async function climateAt(lat: number, lon: number): Promise<{ climate: StopClimate; utc: number }> {
  const y = new Date().getUTCFullYear() - 1;
  const a = await getJson<Archive>(
    `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=${y - 1}-01-01&end_date=${y}-12-31` +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,sunshine_duration&timezone=auto",
    DAY * 30,
  );
  const acc = Array.from({ length: 12 }, () => ({ hi: 0, lo: 0, rain: 0, rainDays: 0, sun: 0, n: 0 }));
  a.daily.time.forEach((t, i) => {
    const hi = a.daily.temperature_2m_max[i], lo = a.daily.temperature_2m_min[i];
    if (hi == null || lo == null) return;
    const c = acc[Number(t.slice(5, 7)) - 1];
    const r = a.daily.precipitation_sum[i] ?? 0;
    c.hi += hi; c.lo += lo; c.rain += r; c.rainDays += r >= 1 ? 1 : 0; c.sun += (a.daily.sunshine_duration[i] ?? 0) / 3600; c.n++;
  });
  const years = 2;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    utc: Math.round((a.utc_offset_seconds / 3600) * 2) / 2,
    climate: {
      hi: acc.map((c) => r1(c.hi / Math.max(1, c.n))),
      lo: acc.map((c) => r1(c.lo / Math.max(1, c.n))),
      rain: acc.map((c) => Math.round(c.rain / years)),
      rainDays: acc.map((c) => Math.round(c.rainDays / years)),
      sun: acc.map((c) => r1(c.sun / Math.max(1, c.n))),
    },
  };
}

export function km(a: number, b: number, c: number, d: number) {
  const R = 6371, r = Math.PI / 180;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Big Wikivoyage places near a stop: "goes well with" ideas for the next stop. */
export async function nearbyStops(lat: number, lon: number, radiusKm: number): Promise<StopHit[]> {
  const q = `SELECT ?i ?page ?coord (SAMPLE(?img) AS ?pic) (SAMPLE(?iso) AS ?cc) (SAMPLE(?cl) AS ?country) (MAX(?n) AS ?links) (GROUP_CONCAT(DISTINCT ?kl; separator="|") AS ?kinds) WHERE {
    SERVICE wikibase:around { ?i wdt:P625 ?coord . bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral ; wikibase:radius "${radiusKm}" . }
    ?page schema:about ?i ; schema:isPartOf <https://en.wikivoyage.org/> .
    ?i wikibase:sitelinks ?n . FILTER(?n >= 25)
    FILTER NOT EXISTS { ?i wdt:P297 ?isoSelf }
    FILTER NOT EXISTS { ?i wdt:P31 wd:Q5107 }
    OPTIONAL { ?i wdt:P18 ?img }
    OPTIONAL { ?i wdt:P17 ?c . ?c wdt:P297 ?iso . ?c rdfs:label ?cl FILTER(LANG(?cl) = "en") }
    OPTIONAL { ?i wdt:P31 ?k . ?k rdfs:label ?kl FILTER(LANG(?kl) = "en") }
  } GROUP BY ?i ?page ?coord ORDER BY DESC(?links) LIMIT 60`;
  const j = await getJson<{ results: { bindings: Row[] } }>(SPARQL + encodeURIComponent(q), DAY * 14, sparqlHeaders);
  const out: StopHit[] = [];
  for (const b of j.results.bindings) {
    const c = point(b.coord?.value);
    const title = decodeURIComponent(b.page?.value.split("/wiki/")[1] ?? "").replace(/_/g, " ");
    if (!c || !title || title.includes("/") || /^(.+ )?(phrasebook|itinerary)$/i.test(title) || /^along /i.test(title)) continue;
    const cc = b.cc?.value ?? null;
    if (cc && AVOID.has(cc)) continue;
    const kinds = (b.kinds?.value ?? "").toLowerCase();
    // provinces and big regions are not a place you sleep in; islands and parks are
    if (/province|autonomous region|state of|federal state|administrative region|region of/.test(kinds) && !/island|park/.test(kinds)) continue;
    if (NOT_A_STOP.test(kinds)) continue;
    out.push({ qid: b.i!.value.split("/").pop()!, title, lat: c.lat, lon: c.lon, country: b.country?.value ?? null, cc, image: file(b.pic?.value), kind: kinds ? pickKind(kinds.split("|")) : null });
  }
  return out;
}

export { UA };
