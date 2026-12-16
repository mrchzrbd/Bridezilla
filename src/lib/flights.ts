import { UA, getJson } from "@/lib/server";
import { AIRLINE_CODE, HUBS, gcKm, legHours, type Hub } from "@/data/airports";

/**
 * Who flies where, read live from the airport's own Wikipedia page ("Airlines and destinations").
 * Wikipedia editors keep these tables current to the season, with sources (OAG, airline schedules).
 */

const DAY = 86400;

export interface Dest { target: string; label: string; kind: "regular" | "seasonal" | "charter"; note?: string }
export interface AirlineRoutes { name: string; code: string | null; dests: Dest[] }
export interface AirportInfo { iata: string; name: string; title: string; lat: number | null; lon: number | null }

export interface Option {
  /** null = direct from Paris */
  via: { iata: string; city: { en: string; fr: string }; lat: number; lon: number } | null;
  /** airlines on the last leg (hub to destination, or Paris to destination when direct) */
  airlines: { name: string; code: string | null; kind: Dest["kind"]; note?: string }[];
  /** airlines on the first leg, Paris to the hub */
  firstLeg: { name: string; code: string | null }[];
  /** one airline can sell the whole trip */
  oneAirline: string | null;
  hours: number;
  legs: { from: string; to: string; km: number; hours: number }[];
  seasonalOnly: boolean;
}

const unlink = (s: string) => s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1");
const clean = (s: string) =>
  unlink(
    s
      .replace(/<ref[^>]*\/>/gi, "")
      .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/\{\{(?:nowrap|nobr)\|([^{}]*)\}\}/gi, "$1"),
  ).trim();

/** The airport's Wikidata item, English Wikipedia article and position, from its IATA code. */
export async function airportInfo(iata: string): Promise<AirportInfo | null> {
  const q = `SELECT ?a ?label ?coord ?article WHERE {
    ?a wdt:P238 "${iata}" .
    ?article schema:about ?a ; schema:isPartOf <https://en.wikipedia.org/> .
    OPTIONAL { ?a wdt:P625 ?coord }
    OPTIONAL { ?a rdfs:label ?label FILTER(LANG(?label) = "en") }
  } LIMIT 5`;
  const j = await getJson<{ results: { bindings: { label?: { value: string }; coord?: { value: string }; article: { value: string } }[] } }>(
    `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
    DAY * 30,
    { headers: { Accept: "application/sparql-results+json" } },
  );
  const rows = j.results.bindings;
  const pick = rows.find((b) => /airport|aeroporto|aeropuerto|aéroport/i.test(decodeURIComponent(b.article.value))) ?? rows[0];
  if (!pick) return null;
  const m = pick.coord?.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
  const title = decodeURIComponent(pick.article.value.split("/wiki/")[1] ?? "").replace(/_/g, " ");
  return { iata, name: pick.label?.value ?? title, title, lat: m ? Number(m[2]) : null, lon: m ? Number(m[1]) : null };
}

/** Index of the "}}" that closes the template opened at `start`. */
function closeOf(text: string, start: number) {
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    const two = text[i] + text[i + 1];
    if (two === "{{") { depth++; i++; }
    else if (two === "}}") { depth--; i++; if (depth === 0) return i + 1; }
  }
  return -1;
}

function splitTop(body: string, sep: string) {
  const out: string[] = [];
  let dl = 0, dt = 0, cur = "";
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === "[[") { dl++; cur += two; i++; continue; }
    if (two === "]]") { dl--; cur += two; i++; continue; }
    if (two === "{{") { dt++; cur += two; i++; continue; }
    if (two === "}}") { dt--; cur += two; i++; continue; }
    if (body.startsWith(sep, i) && dl === 0 && dt === 0) { out.push(cur); cur = ""; i += sep.length - 1; continue; }
    cur += body[i];
  }
  out.push(cur);
  return out;
}

function airlineName(cell: string) {
  const m = cell.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
  const raw = m ? (m[2] ?? m[1]) : clean(cell);
  return raw.replace(/\s*\((?:airline|airlines|company)\)\s*/i, "").replace(/\{\{[^}]*\}\}/g, "").trim();
}

function destsOf(cell: string): Dest[] {
  const out: Dest[] = [];
  const text = cell.replace(/<ref[^>]*\/>/gi, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  let kind: Dest["kind"] = "regular";
  const re = /'''\s*(Seasonal charter|Charter|Seasonal)\s*:?\s*'''|\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\s*(\(([^)]*)\))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[1]) {
      kind = /charter/i.test(m[1]) ? "charter" : "seasonal";
      continue;
    }
    const target = m[2].trim();
    if (/^(File|Image|Category):/i.test(target)) continue;
    out.push({ target, label: (m[3] ?? m[2]).trim(), kind, note: m[5]?.trim() });
  }
  return out;
}

/** Airlines and their destinations, from the airport article's route table. */
export async function airportRoutes(title: string): Promise<AirlineRoutes[]> {
  const r = await fetch(`https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(title.replace(/ /g, "_"))}&action=raw`, {
    headers: { "User-Agent": UA },
    next: { revalidate: DAY * 3 },
  });
  if (!r.ok) throw new Error(`Wikipedia answered ${r.status}`);
  let text = await r.text();
  const start = text.search(/==\s*Airlines and destinations\s*==/i);
  if (start < 0) return [];
  text = text.slice(start);
  const end = text.slice(30).search(/\n==[^=]/);
  if (end > 0) text = text.slice(0, end + 30);
  // passenger part only (cargo airlines have their own table)
  const cargo = text.search(/===\s*Cargo\s*===/i);
  if (cargo > 0) text = text.slice(0, cargo);

  const out: AirlineRoutes[] = [];
  const add = (airline: string, dests: Dest[]) => {
    if (!airline || !dests.length) return;
    const prev = out.find((a) => a.name === airline);
    if (prev) prev.dests.push(...dests);
    else out.push({ name: airline, code: AIRLINE_CODE[airline] ?? null, dests });
  };

  // 1. {{Airport-dest-list | airline | destinations | airline | destinations ... }}
  let i = text.indexOf("{{Airport-dest-list");
  while (i >= 0) {
    const e = closeOf(text, i);
    if (e < 0) break;
    const parts = splitTop(text.slice(i + 2, e - 2), "|").slice(1).filter((p) => !/^\s*[\w ]+=/.test(p));
    for (let k = 0; k + 1 < parts.length; k += 2) add(airlineName(parts[k]), destsOf(parts[k + 1]));
    i = text.indexOf("{{Airport-dest-list", e);
  }

  // 2. older wikitables: rows separated by |-, cells by || or new lines starting with |
  if (!out.length) {
    for (const row of text.split(/\n\|-[^\n]*/)) {
      const cells = row.split(/\n\||\|\|/).map((c) => c.trim()).filter((c) => c && !c.startsWith("!") && !c.startsWith("{|") && !c.startsWith("class="));
      if (cells.length >= 2 && /\[\[/.test(cells[0])) add(airlineName(cells[0]), destsOf(cells[1]));
    }
  }
  return out;
}

const PARIS: [number, number] = [49.01, 2.55];

/** Ways to get there from Paris: direct, or one change at a hub that has flights from Paris. */
export function optionsFrom(airport: AirportInfo, routes: AirlineRoutes[], fallbackHours: number): Option[] {
  if (airport.lat == null || airport.lon == null) return [];
  const dest: [number, number] = [airport.lat, airport.lon];
  const byHub = new Map<string, { hub: Hub; airlines: Option["airlines"] }>();
  for (const a of routes) {
    for (const d of a.dests) {
      const hub = HUBS.find((h) => h.match.test(d.target) || h.match.test(d.label));
      if (!hub) continue;
      if (hub.iata !== "CDG" && !hub.fromParis.length) continue;
      const cur = byHub.get(hub.iata) ?? { hub, airlines: [] };
      if (!cur.airlines.some((x) => x.name === a.name)) cur.airlines.push({ name: a.name, code: a.code, kind: d.kind, note: d.note });
      byHub.set(hub.iata, cur);
    }
  }
  const options: Option[] = [];
  for (const { hub, airlines } of byHub.values()) {
    const ended = (n?: string) => !!n && /^ends|terminat/i.test(n);
    const live = airlines.filter((x) => !ended(x.note));
    if (!live.length) continue;
    if (hub.iata === "CDG") {
      const km = gcKm(PARIS, dest);
      options.push({ via: null, airlines: live, firstLeg: [], oneAirline: live[0].name, hours: legHours(km), legs: [{ from: "PAR", to: airport.iata, km, hours: legHours(km) }], seasonalOnly: live.every((x) => x.kind !== "regular") });
      continue;
    }
    const k1 = gcKm(PARIS, [hub.lat, hub.lon]);
    const k2 = gcKm([hub.lat, hub.lon], dest);
    // a detour of more than 45% isn't a real option (e.g. Bali via Amsterdam is, Corsica via Doha isn't)
    if (k1 + k2 > gcKm(PARIS, dest) * 1.45 + 300) continue;
    const layover = k1 < 2500 && k2 < 2500 ? 1.5 : 2;
    const h1 = legHours(k1), h2 = legHours(k2);
    const same = live.find((x) => hub.fromParis.includes(x.name))?.name ?? null;
    options.push({
      via: { iata: hub.iata, city: hub.city, lat: hub.lat, lon: hub.lon },
      airlines: live,
      firstLeg: hub.fromParis.map((n) => ({ name: n, code: AIRLINE_CODE[n] ?? null })),
      oneAirline: same,
      hours: h1 + layover + h2,
      legs: [
        { from: "PAR", to: hub.iata, km: k1, hours: h1 },
        { from: hub.iata, to: airport.iata, km: k2, hours: h2 },
      ],
      seasonalOnly: live.every((x) => x.kind !== "regular"),
    });
  }
  // year-round, one-ticket options first; then by time
  const rank = (o: Option) => o.hours + (o.seasonalOnly ? 3 : 0) + (o.oneAirline || !o.via ? 0 : 1);
  options.sort((a, b) => rank(a) - rank(b));
  // if nothing connects in one change, keep the hint from the catalogue
  if (!options.length && fallbackHours) return [];
  return options.slice(0, 10);
}

/** Optional live fares from Aviasales (Travelpayouts Data API, free token). */
export async function liveFares(iata: string, month: string, token: string) {
  const u = `https://api.travelpayouts.com/aviasales/v3/prices_for_dates?origin=PAR&destination=${iata}&departure_at=${month}&return_at=${month}&currency=eur&sorting=price&limit=30&one_way=false&token=${token}`;
  const j = await getJson<{ success: boolean; data: { price: number; airline: string; transfers: number; return_transfers: number; duration: number; departure_at: string; return_at: string; link: string; origin_airport: string; destination_airport: string }[] }>(u, 3600 * 6);
  return j.success ? j.data : [];
}
