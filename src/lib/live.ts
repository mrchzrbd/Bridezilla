import live from "@/data/live.json";
import type { Destination } from "@/data/types";
import { advisoryUrl, ADVISORY_SLUG } from "@/data/advisory";
import { HERO_DIR, HERO_FILES, HERO_NARROW } from "@/data/heroes";
import { useFetch } from "./useFetch";

/**
 * Data refreshed at every deploy by scripts/refresh-data.ts.
 * Everything here has a named source and a date; the app shows both.
 */

export interface Photo { t: string; w: number; h: number; a: string; l: string; p: string; c: string }
export interface Climate { hi: number[]; lo: number[]; rain: number[]; hum: number[]; cloud: number[] }
interface StepMeta { ok: boolean; at: string | null; error?: string }
interface Live {
  meta: { generatedAt?: string; climate?: StepMeta; temps?: StepMeta; photos?: StepMeta; heroes?: StepMeta; prices?: StepMeta; visa?: StepMeta; advisories?: StepMeta };
  climatePeriod: string;
  climate: Record<string, Climate>;
  /** Open-Meteo ERA5-Land highs and lows, one full year */
  temps?: Record<string, { hi: number[]; lo: number[] }>;
  tempsYear?: string;
  hero: Record<string, Photo>;
  prices: Record<string, { level: number; year: string }>;
  visaDate: string | null;
  advisories: Record<string, { slug: string; ok: boolean }>;
}
export const LIVE = live as unknown as Live;

/* ----------------------------------------------------------------- sources */

export type SourceId = "nasa" | "commons" | "worldbank" | "passport" | "diplomatie" | "openmeteo" | "frankfurter" | "wikivoyage" | "osm" | "editorial";
export const SOURCES: Record<SourceId, { name: string; url: string; what: { en: string; fr: string }; licence: string }> = {
  nasa: { name: "NASA POWER", url: "https://power.larc.nasa.gov/", what: { en: "Monthly climate averages over 25 years", fr: "Moyennes climatiques mensuelles sur 25 ans" }, licence: "Public domain (NASA)" },
  commons: { name: "Wikimedia Commons", url: "https://commons.wikimedia.org/wiki/Commons:Quality_images", what: { en: "Photos reviewed as Quality or Featured images", fr: "Photos labellisées « Quality » ou « Featured »" }, licence: "Each photo's own licence (CC BY, CC BY-SA…)" },
  worldbank: { name: "World Bank", url: "https://data.worldbank.org/indicator/PA.NUS.PPP", what: { en: "Local price level compared with France (PPP)", fr: "Niveau des prix comparé à la France (PPA)" }, licence: "CC BY 4.0" },
  passport: { name: "Passport Index dataset", url: "https://github.com/ilyankou/passport-index-dataset", what: { en: "Visa rules for each passport", fr: "Règles de visa pour chaque passeport" }, licence: "MIT" },
  diplomatie: { name: "France Diplomatie", url: "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/", what: { en: "Official travel advice and alerts", fr: "Conseils aux voyageurs et alertes officiels" }, licence: "Licence Ouverte 2.0" },
  openmeteo: { name: "Open-Meteo", url: "https://open-meteo.com/", what: { en: "7-day forecast, recent years and sea temperature", fr: "Prévisions 7 jours, années récentes et température de la mer" }, licence: "CC BY 4.0" },
  frankfurter: { name: "Frankfurter (ECB)", url: "https://frankfurter.dev/", what: { en: "Exchange rates published by the European Central Bank", fr: "Taux de change publiés par la Banque centrale européenne" }, licence: "Free" },
  wikivoyage: { name: "Wikivoyage", url: "https://www.wikivoyage.org/", what: { en: "Travel guide listings and practical tips", fr: "Adresses et conseils pratiques du guide" }, licence: "CC BY-SA" },
  osm: { name: "OpenStreetMap", url: "https://www.openstreetmap.org/copyright", what: { en: "Maps and nearby places", fr: "Cartes et lieux à proximité" }, licence: "ODbL" },
  editorial: { name: "Honeymoon HQ", url: "/sources#method", what: { en: "Our estimates, checked against the data above", fr: "Nos estimations, vérifiées avec les données ci-dessus" }, licence: "" },
};

export function fmtDate(iso: string | null | undefined, lang: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/* ------------------------------------------------------------------ photos */

/** Wikimedia serves only these widths to other sites. */
const STEPS = [250, 330, 500, 960, 1280, 1920];
export function photoUrl(p: Photo, want = 960) {
  if (!p.t.includes("/500px-")) return p.t; // small original, served as is
  // only widths smaller than the original exist as thumbnails
  const ok = STEPS.filter((x) => x < p.w);
  const w = ok.find((x) => x >= want) ?? ok[ok.length - 1] ?? 500;
  return p.t.replace("/500px-", `/${w}px-`);
}
/** The hand-picked photo, or the curated search result; if the build could not reach Commons, the pick is built from its file name. */
export const heroOf = (d: Destination): Photo | null => {
  if (d.trip) {
    if (!d.heroFile) return null;
    const n = encodeURIComponent(d.heroFile.replace(/ /g, "_"));
    return { t: `https://commons.wikimedia.org/wiki/Special:FilePath/${n}?width=1280`, w: 1280, h: 850, a: "Wikimedia Commons", l: "see source", p: `https://commons.wikimedia.org/wiki/File:${n}`, c: "" };
  }
  const live = LIVE.hero[d.id];
  const file = HERO_FILES[d.id];
  if (!file || (live && decodeURIComponent(live.p).replace(/_/g, " ").endsWith(file))) return live ?? null;
  const name = encodeURIComponent(file.replace(/ /g, "_"));
  return {
    t: `https://upload.wikimedia.org/wikipedia/commons/thumb/${HERO_DIR[d.id]}/${name}/500px-${name}`,
    w: HERO_NARROW[d.id] ?? 1000, // size unknown here: stay at or under 960 px
    h: 700,
    a: "Wikimedia Commons",
    l: "see source",
    p: `https://commons.wikimedia.org/wiki/File:${name}`,
    c: "",
  };
};
export const creditOf = (p: Photo) => `${p.a} · ${p.l}`;

export function useGallery(id: string) {
  const { data, loading } = useFetch<Record<string, Photo[]>>("/data/gallery.json");
  return { photos: data?.[id] ?? [], loading };
}

/* ----------------------------------------------------------------- climate */

/** NASA 25-year rain, humidity and cloud, with Open-Meteo highs and lows when available. */
export function climateOf(d: Destination): (Climate & { tempSource: SourceId }) | null {
  if (d.climateLive) return { ...d.climateLive, tempSource: "openmeteo" };
  const c = LIVE.climate[d.id];
  if (!c) return null;
  const t = LIVE.temps?.[d.id];
  return t ? { ...c, hi: t.hi, lo: t.lo, tempSource: "openmeteo" } : { ...c, tempSource: "nasa" };
}

export interface MonthClimate {
  hi: number;
  lo: number;
  rain: number;
  hum: number;
  cloud: number;
  /** 0 to 1, how pleasant this month is for a holiday there */
  comfort: number;
  issues: ("hot" | "cold" | "wet" | "humid" | "grey")[];
}

/**
 * A plain, explainable comfort score from the 25-year averages.
 * Warm and dry is best; very hot, cold, wet, humid or grey months lose points.
 * Mountain and Nordic places are judged against milder ideals.
 */
export function monthClimate(d: Destination, month: number): MonthClimate | null {
  const c = climateOf(d);
  if (!c) return null;
  const i = month - 1;
  const hi = c.hi[i], lo = c.lo[i], rain = c.rain[i], hum = c.hum[i], cloud = c.cloud[i];
  const cool = d.region === "Nordics" || d.region === "Alps" || (d.vibes.beach ?? 0) <= 1;
  const [ideal0, ideal1] = cool ? [17, 27] : [24, 32];
  const issues: MonthClimate["issues"] = [];
  let t = 1;
  if (hi < ideal0) { t = Math.max(0, 1 - (ideal0 - hi) / 10); if (t < 0.7) issues.push("cold"); }
  if (hi > ideal1) { t = Math.max(0, 1 - (hi - ideal1) / 6); if (t < 0.7) issues.push("hot"); }
  const r = rain <= 60 ? 1 : Math.max(0, 1 - (rain - 60) / 220);
  if (rain > 150) issues.push("wet");
  const h = hum > 80 && hi > 26 ? 0.85 : 1;
  if (h < 1) issues.push("humid");
  const g = cloud > 70 ? 0.85 : 1;
  if (g < 1 && !issues.includes("wet")) issues.push("grey");
  return { hi, lo, rain, hum, cloud, comfort: Math.round((0.55 * t + 0.45 * r) * h * g * 100) / 100, issues };
}

/* ------------------------------------------------------------------ prices */

export const priceLevel = (cc: string) => LIVE.prices[cc] ?? null;

const PARIS = { lat: 49.0097, lon: 2.5479 };
/** Great-circle distance from Paris-CDG in km. */
export function kmFromParis(d: Destination) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(d.lat - PARIS.lat), dLon = rad(d.lon - PARIS.lon);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(PARIS.lat)) * Math.cos(rad(d.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(a)));
}

/** Search links that open with their dates, airport and two adults already filled in. */
export function bookingLinks(d: Destination, opts: { from: string; start?: string | null; end?: string | null }) {
  const { from, start, end } = opts;
  const place = d.guidePages[0] ?? d.name.split(/[&,(]/)[0].trim();
  const dates = start && end ? ` on ${start} through ${end}` : "";
  return {
    flights: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${place} from ${from}${dates}`)}&curr=EUR`,
    skyscanner: `https://www.skyscanner.fr/transport/vols/${from.toLowerCase()}/${encodeURIComponent(place)}/`,
    hotels: `https://www.google.com/travel/hotels/${encodeURIComponent(place)}?${start && end ? `checkin=${start}&checkout=${end}&` : ""}adults=2&curr=EUR`,
    booking: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(place)}&group_adults=2&no_rooms=1${start && end ? `&checkin=${start}&checkout=${end}` : ""}`,
  };
}

/* -------------------------------------------------------- travel advice */

export function advisoryFor(cc: string) {
  const slug = LIVE.advisories[cc]?.slug ?? ADVISORY_SLUG[cc] ?? null;
  if (!slug) return null;
  return { alerts: advisoryUrl(slug, "alerts"), security: advisoryUrl(slug, "security"), entry: advisoryUrl(slug, "entry"), checked: LIVE.advisories[cc]?.ok ?? null };
}
