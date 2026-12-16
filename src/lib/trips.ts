import type { Destination, Region, Vibe } from "@/data/types";
import type { StopClimate, StopProfile } from "./stops";
import { EU, countryName } from "./countries";

/**
 * Trips the couple build themselves: 1 to 5 stops (any place with a Wikivoyage guide), nights at each.
 * A trip is stored in the shared space with a small snapshot of each stop's data,
 * and turned into a Destination so every page and tool of the app works on it.
 */

export type StopSnap = Pick<StopProfile, "qid" | "title" | "lat" | "lon" | "cc" | "currency" | "image" | "wiki" | "kind" | "utc" | "population" | "elevation" | "climate"> & {
  name: { en: string; fr: string };
  countryName: { en: string; fr: string };
  airports: StopProfile["airports"];
};

export interface TripStop { title: string; nights: number; snap: StopSnap }

export interface TripPlan {
  id: string; // "t-…"
  name?: string;
  stops: TripStop[];
  /** catalogue idea it was started from */
  from?: string;
  by: string;
  at: string;
}

export const isTripId = (id: string) => id.startsWith("t-");
export const snapOf = (p: StopProfile): StopSnap => ({
  qid: p.qid, title: p.title, lat: p.lat, lon: p.lon, cc: p.cc, currency: p.currency, image: p.image, wiki: p.wiki, kind: p.kind, utc: p.utc,
  population: p.population, elevation: p.elevation, climate: p.climate, name: p.name, countryName: p.countryName, airports: p.airports.slice(0, 3),
});

/* ------------------------------------------------------------------ regions */

const R: [Region, string][] = [
  ["Mediterranean", "ES PT IT GR HR MT CY TR ME AL SI MC TN MA EG IL LB"],
  ["Western Europe", "FR BE NL LU DE GB IE DK PL CZ HU SK RO BG RS BA MK AD SM VA LT LV EE UA MD BY"],
  ["Alps", "CH AT LI"],
  ["Nordics", "NO SE FI IS GL FO"],
  ["Atlantic islands", "CV"],
  ["Indian Ocean", "MV MU SC RE LK IN MG NP BT BD KM YT"],
  ["Southeast Asia", "TH VN KH LA MY SG ID PH MM BN TL"],
  ["East Asia", "JP KR CN TW HK MO MN"],
  ["Africa & Middle East", "AE OM QA BH KW SA JO ZA NA BW TZ KE ZW ZM RW UG ET MZ GH SN NG DZ"],
  ["Americas", "US CA MX CU DO JM BS BB LC GD AG KN DM VC TT CR PA BZ GT HN NI SV CO PE EC BO CL AR BR UY PY VE GY SR GP MQ PR AW CW"],
  ["Pacific", "AU NZ FJ PF NC VU WS TO CK PW FM MH KI"],
];
const REGION_OF = new Map(R.flatMap(([r, ccs]) => ccs.split(" ").map((c) => [c, r] as const)));
export const regionOf = (cc: string | null, lat: number, lon: number): Region =>
  (cc && REGION_OF.get(cc)) || (lat > 55 ? "Nordics" : lon < -30 ? "Americas" : lon > 100 ? (lat < -10 ? "Pacific" : "East Asia") : lon > 60 ? "Indian Ocean" : lat < 30 ? "Africa & Middle East" : "Western Europe");

/* ------------------------------------------------------------------ climate */

/** 0..1 comfort of a month at a stop: warm and dry best; cold, very hot or wet months lose points. */
export function comfort(c: StopClimate, m: number, cool = false) {
  const i = m - 1;
  const hi = c.hi[i], rain = c.rain[i], wet = c.rainDays[i] ?? 0;
  const [a, b] = cool ? [16, 27] : [22, 31];
  let t = 1;
  if (hi < a) t = Math.max(0, 1 - (a - hi) / 10);
  if (hi > b) t = Math.max(0, 1 - (hi - b) / 7);
  const r = rain <= 60 ? 1 : Math.max(0, 1 - (rain - 60) / 240);
  const d = wet <= 8 ? 1 : Math.max(0.4, 1 - (wet - 8) / 25);
  return Math.round((0.55 * t + 0.45 * r) * d * 100) / 100;
}
export const coolStop = (s: StopSnap) => (s.elevation ?? 0) > 1200 || Math.abs(s.lat) > 50 || s.kind === "mountain" || s.kind === "big city" || s.kind === "city";

/** Comfort of each month for the whole trip: the weakest stop sets the score (nights weight it). */
export function tripMonths(stops: TripStop[]) {
  return Array.from({ length: 12 }, (_, i) => {
    const per = stops.map((s) => (s.snap.climate ? comfort(s.snap.climate, i + 1, coolStop(s.snap)) : 0.6));
    if (!per.length) return 0;
    const min = Math.min(...per);
    const avg = per.reduce((a, b) => a + b, 0) / per.length;
    return Math.round((0.6 * min + 0.4 * avg) * 100) / 100;
  });
}

/* ------------------------------------------------------------------ money */

/** Typical spend per day for two, from the World Bank price level vs France (1 = French prices). */
export function dailyFromLevel(level: number | null): Destination["dailyCost"] {
  const l = Math.max(0.3, Math.min(1.7, level ?? 0.8));
  const k = (base: number) => Math.round((base * (0.35 + 0.65 * l)) / 10) * 10;
  return { budget: k(150), mid: k(330), luxury: k(900) };
}

export function km(a: number, b: number, c: number, d: number) {
  const R = 6371, r = Math.PI / 180;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const CDG = { lat: 49.0097, lon: 2.5479 };

/** Door-to-door hours and a typical economy return fare from Paris, from the distance. */
export function flightGuess(lat: number, lon: number) {
  const d = km(CDG.lat, CDG.lon, lat, lon);
  const direct = d < 3500;
  const hours = Math.round((0.5 + (d * 1.04) / 840 + (direct ? 0 : 2.2)) * 2) / 2;
  const mid = d < 1500 ? 150 + d * 0.06 : d < 4000 ? 220 + d * 0.06 : 380 + d * 0.052;
  return { km: Math.round(d), hours, direct, cost: [Math.round((mid * 0.75) / 10) * 10, Math.round((mid * 1.3) / 10) * 10] as [number, number] };
}

/** How to get from one stop to the next, as a hint. */
export function hop(a: StopSnap, b: StopSnap) {
  const d = km(a.lat, a.lon, b.lat, b.lon);
  const sameCountry = a.cc === b.cc;
  const fastTrain = new Set(["CN", "JP", "FR", "ES", "IT", "DE", "KR", "TW", "CH", "AT", "NL", "BE", "GB"]);
  const island = a.kind === "island" || b.kind === "island";
  const mode: "walk" | "drive" | "train" | "ferry" | "flight" =
    d < 3 ? "walk" : island && d < 250 ? "ferry" : d < 180 ? "drive" : sameCountry && fastTrain.has(a.cc ?? "") && d < 1400 ? "train" : d < 450 && sameCountry ? "drive" : "flight";
  const hours = mode === "walk" ? d / 4.5 : mode === "drive" ? d / 60 + 0.3 : mode === "ferry" ? d / 30 + 1 : mode === "train" ? d / 250 + 0.7 : d / 700 + 2.5;
  return { km: Math.round(d), mode, hours: Math.round(hours * 2) / 2 };
}

/* -------------------------------------------------------------- destination */

const VIBE_BY_KIND: Record<string, Partial<Record<Vibe, number>>> = {
  island: { beach: 5, romance: 4, nature: 4, wellness: 3 },
  beach: { beach: 5, romance: 4, wellness: 3 },
  park: { nature: 5, adventure: 4, wildlife: 4, remote: 3 },
  mountain: { mountain: 5, nature: 4, adventure: 4, romance: 3 },
  "big city": { city: 5, food: 5, culture: 4, nightlife: 4 },
  city: { city: 4, culture: 4, food: 4, romance: 3 },
  region: { nature: 3, culture: 3, food: 3 },
};

const MONTH_OK = 0.62, MONTH_BEST = 0.78;

/** Turn a trip into a Destination, so every page, score and tool of the app works on it. */
export function tripToDest(t: TripPlan, priceLevel: (cc: string) => { level: number } | null): Destination | null {
  const stops = t.stops;
  if (!stops.length) return null;
  const first = stops[0].snap;
  const names = stops.map((s) => s.snap.name.en);
  const namesFr = stops.map((s) => s.snap.name.fr);
  const ccs = [...new Set(stops.map((s) => s.snap.cc).filter(Boolean) as string[])];
  const months = tripMonths(stops);
  const best = months.map((v, i) => (v >= MONTH_BEST ? i + 1 : 0)).filter(Boolean);
  const ok = months.map((v, i) => (v >= MONTH_OK && v < MONTH_BEST ? i + 1 : 0)).filter(Boolean);
  // flying in to the first stop and home from the last one
  const fIn = flightGuess(first.lat, first.lon);
  const last = stops[stops.length - 1].snap;
  const fOut = flightGuess(last.lat, last.lon);
  const nightsTotal = stops.reduce((a, s) => a + s.nights, 0);
  const level = (cc: string | null) => (cc ? priceLevel(cc)?.level ?? null : null);
  const daily = stops.map((s) => ({ n: s.nights, c: dailyFromLevel(level(s.snap.cc)) }));
  const w = (k: keyof Destination["dailyCost"]) => Math.round(daily.reduce((a, x) => a + x.c[k] * x.n, 0) / Math.max(1, nightsTotal) / 10) * 10;
  const vibes: Partial<Record<Vibe, number>> = {};
  for (const s of stops) for (const [k, v] of Object.entries(VIBE_BY_KIND[s.snap.kind ?? "city"] ?? VIBE_BY_KIND.city)) vibes[k as Vibe] = Math.max(vibes[k as Vibe] ?? 0, v);
  if (stops.length > 1) vibes.adventure = Math.max(vibes.adventure ?? 0, 3);
  vibes.romance = Math.max(vibes.romance ?? 0, 3);
  const parisJuly = 2;
  const join = (xs: string[], and: string) => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);
  const climate = first.climate;
  return {
    id: t.id,
    name: t.name || join(names, "&"),
    country: [...new Set(stops.map((s) => (s.snap.cc ? countryName(s.snap.cc, "en") : s.snap.countryName.en)).filter(Boolean))].join(", "),
    countryCode: first.cc ?? "FR",
    region: regionOf(first.cc, first.lat, first.lon),
    europe: ccs.every((c) => EU.has(c) || ["CH", "NO", "IS", "GB", "ME", "AL", "RS", "BA", "MK", "MC", "AD", "SM", "VA", "LI"].includes(c)),
    lat: first.lat,
    lon: first.lon,
    tagline: stops.length > 1 ? `${join(names, "then")} · ${nightsTotal} nights` : `${first.countryName.en} · ${first.kind ?? "place"}`,
    description: undefined,
    vibes,
    bestMonths: best,
    okMonths: ok,
    flightHours: Math.max(fIn.hours, fOut.hours),
    direct: fIn.direct,
    timeDiff: Math.round((first.utc - parisJuly) * 2) / 2,
    dailyCost: { budget: w("budget"), mid: w("mid"), luxury: w("luxury") },
    flightCost: [Math.round((fIn.cost[0] + fOut.cost[0]) / 2), Math.round((fIn.cost[1] + fOut.cost[1]) / 2 + (stops.length > 1 && first.cc !== last.cc ? 60 : 0))],
    idealNights: [Math.max(5, stops.length * 3), Math.max(8, stops.length * 5)],
    currency: first.currency ?? "EUR",
    guidePages: stops.map((s) => s.title),
    wiki: first.wiki ?? first.title,
    tier: "explore",
    airport: first.airports[0]?.iata,
    fr: { tagline: stops.length > 1 ? `${join(namesFr, "puis")} · ${nightsTotal} nuits` : `${first.countryName.fr}` },
    trip: { stops, months, nights: nightsTotal, nameFr: t.name || join(namesFr, "et"), airport: first.airports[0]?.iata ?? null, homeAirport: last.airports[0]?.iata ?? null },
    heroFile: first.image ?? null,
    climateLive: climate ? { hi: climate.hi, lo: climate.lo, rain: climate.rain, hum: climate.hi.map(() => 65), cloud: climate.sun.map((h) => Math.round(Math.max(10, Math.min(90, 100 - h * 8)))) } : undefined,
  };
}
