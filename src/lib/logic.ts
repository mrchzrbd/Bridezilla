import { ALL } from "@/data/destinations";
import { VIBES, type Destination, type Level, type Region, type Vibe } from "@/data/types";
import type { Lang } from "./model";
import { kmFromParis, monthClimate, type SourceId } from "./live";

export type MonthRating = "great" | "fine" | "avoid";

/** What travel editors and guides say about the month (crowds, storms, closures). */
export function editorialRating(d: Destination, month: number): MonthRating {
  if (d.bestMonths.includes(month)) return "great";
  if (d.okMonths.includes(month)) return "fine";
  return "avoid";
}

/**
 * The month verdict: the editorial view, checked against 25 years of NASA
 * climate averages. Climate can only make a verdict more cautious (a "great"
 * month that averages 200 mm of rain becomes "fine"); it never hides the
 * reasons editors avoid a month, such as hurricanes or crowds.
 */
export function monthRating(d: Destination, month: number): MonthRating {
  const ed = editorialRating(d, month);
  const mc = monthClimate(d, month);
  if (!mc) return ed;
  if (ed === "great" && mc.comfort < 0.55) return "fine";
  if (ed === "fine" && mc.comfort < 0.3) return "avoid";
  return ed;
}

export function flightPerPerson(d: Destination, level: Level) {
  const [lo, hi] = d.flightCost;
  if (level === "budget") return lo;
  if (level === "luxury") return hi;
  return Math.round((lo + hi) / 2);
}

/** Estimated total for the couple: stay, food, activities, local transport and 2 return flights. */
/** A trip the couple built carries its own nights; catalogue places use the nights asked for. */
export function estimateTotal(d: Destination, nights: number, level: Level) {
  if (d.trip?.nights) nights = d.trip.nights;
  return nights * d.dailyCost[level] + 2 * flightPerPerson(d, level);
}

/** The most comfortable level that fits the budget, or null. */
export function bestLevelFor(d: Destination, nights: number, budget: number): Level | null {
  for (const l of ["luxury", "mid", "budget"] as Level[]) if (estimateTotal(d, nights, l) <= budget) return l;
  return null;
}

import { NAME_FR } from "@/data/fr";

export function dname(d: Destination, lang: Lang) {
  return (lang === "fr" && (d.trip?.nameFr || NAME_FR[d.id])) || d.name;
}

export function tagline(d: Destination, lang: Lang) {
  return (lang === "fr" && d.fr?.tagline) || d.tagline;
}
export function description(d: Destination, lang: Lang) {
  return (lang === "fr" && d.fr?.description) || d.description || "";
}

/* ------------------------------------------------------------------ */
/*  "Easy from France" signals: shown as badges, never used to hide    */
/* ------------------------------------------------------------------ */
export type Signal = "direct" | "jetlag" | "euro" | "french" | "short";
export const FRENCH_SPEAKING = new Set(["FR", "RE", "GP", "MQ", "PF", "MU", "SC", "MA", "BE", "CH", "LU", "MC", "SN", "MG", "TN", "NC"]);

export function signals(d: Destination): Signal[] {
  const out: Signal[] = [];
  if (d.flightHours <= 4) out.push("short");
  if (d.direct) out.push("direct");
  if (Math.abs(d.timeDiff) <= 2) out.push("jetlag");
  if (d.currency === "EUR") out.push("euro");
  if (FRENCH_SPEAKING.has(d.countryCode)) out.push("french");
  return out;
}
export const SIGNAL_LABEL: Record<Signal, { en: string; fr: string }> = {
  short: { en: "Under 4h away", fr: "À moins de 4 h" },
  direct: { en: "Direct from Paris", fr: "Vol direct depuis Paris" },
  jetlag: { en: "Little jet lag", fr: "Peu de décalage" },
  euro: { en: "Pays in euros", fr: "Paiement en euros" },
  french: { en: "French spoken", fr: "On y parle français" },
};

/* ------------------------------------------------------------------ */
/*  Filters                                                            */
/* ------------------------------------------------------------------ */
export interface Filters {
  q: string;
  vibes: Vibe[];
  regions: Region[];
  scope: "any" | "europe" | "world";
  budget: number | null;
  level: Level;
  month: number | null;
  nights: number;
  maxFlight: number | null;
  directOnly: boolean;
  sort: "fit" | "cost" | "flight" | "name";
}

export const DEFAULT_FILTERS: Filters = {
  q: "",
  vibes: [],
  regions: [],
  scope: "any",
  budget: null,
  level: "mid",
  month: null,
  nights: 12,
  maxFlight: null,
  directOnly: false,
  sort: "fit",
};

export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const HAY = new Map<string, string>();
export function haystack(d: Destination) {
  let h = HAY.get(d.id);
  if (!h) {
    h = norm(
      [
        d.name, NAME_FR[d.id] ?? "", d.country, d.region, d.tagline, d.fr?.tagline ?? "", d.description ?? "", d.fr?.description ?? "",
        ...(d.highlights ?? []), ...(d.activities ?? []), ...(d.stayTypes ?? []), ...(d.foods ?? []),
        ...Object.keys(d.vibes),
      ].join(" "),
    );
    HAY.set(d.id, h);
  }
  return h;
}

export function passes(d: Destination, f: Filters) {
  if (f.q && !norm(f.q).split(/\s+/).every((w) => haystack(d).includes(w))) return false;
  if (f.scope === "europe" && !d.europe) return false;
  if (f.scope === "world" && d.europe) return false;
  if (f.regions.length && !f.regions.includes(d.region)) return false;
  if (f.vibes.length && !f.vibes.every((v) => (d.vibes[v] ?? 0) >= 3)) return false;
  if (f.maxFlight != null && d.flightHours > f.maxFlight) return false;
  if (f.directOnly && !d.direct) return false;
  if (f.budget != null && estimateTotal(d, f.nights, "budget") > f.budget) return false;
  if (f.month && monthRating(d, f.month) === "avoid") return false;
  return true;
}

export interface ScorePart {
  label: { en: string; fr: string };
  pts: number;
  source: SourceId;
}

/** Every factor of the fit score, with its points and where the data comes from. */
export function fitParts(d: Destination, f: Partial<Filters>): ScorePart[] {
  const parts: ScorePart[] = [{ label: { en: "Starting point", fr: "Point de départ" }, pts: 50, source: "editorial" }];
  const vibes = f.vibes ?? [];
  if (vibes.length) {
    const avg = vibes.reduce((a, v) => a + (d.vibes[v] ?? 0), 0) / vibes.length;
    parts.push({ label: { en: `Matches the moods you picked (${avg.toFixed(1)}/5)`, fr: `Correspond aux ambiances choisies (${avg.toFixed(1)}/5)` }, pts: Math.round(avg * 8 - 20), source: "editorial" });
  } else {
    const r = d.vibes.romance ?? 2;
    parts.push({ label: { en: `Romance rating ${r}/5`, fr: `Note romantique ${r}/5` }, pts: r * 3, source: "editorial" });
  }
  if (f.month) {
    const r = monthRating(d, f.month);
    const mc = monthClimate(d, f.month);
    const facts = mc ? ` · ${Math.round(mc.hi)}°, ${mc.rain} mm` : "";
    const ed = editorialRating(d, f.month);
    const downgraded = ed !== r;
    parts.push({
      label: {
        en: (r === "great" ? "Ideal month" : r === "fine" ? "Good month, some compromises" : "Off-season") + facts + (downgraded ? " (climate data lowered the editors' rating)" : ""),
        fr: (r === "great" ? "Mois idéal" : r === "fine" ? "Bon mois, quelques compromis" : "Hors saison") + facts + (downgraded ? " (les données climat ont baissé la note)" : ""),
      },
      pts: r === "great" ? 20 : r === "fine" ? 4 : -25,
      source: mc ? "nasa" : "editorial",
    });
  }
  if (f.budget != null && f.nights) {
    const lvl = bestLevelFor(d, f.nights, f.budget);
    parts.push({
      label: lvl
        ? { en: `${LEVEL_LABEL[lvl].en} trip fits the budget`, fr: `Voyage ${LEVEL_LABEL[lvl].fr.toLowerCase()} dans le budget` }
        : { en: "Over budget even on a shoestring", fr: "Hors budget même en version économique" },
      pts: lvl === "luxury" ? 12 : lvl === "mid" ? 8 : lvl === "budget" ? 2 : -30,
      source: "editorial",
    });
  }
  if (f.nights) {
    const [a, b] = d.idealNights;
    if (f.nights < a) parts.push({ label: { en: `Short for the distance (${kmFromParis(d).toLocaleString("en")} km): ${a}+ nights is better`, fr: `Court pour la distance (${kmFromParis(d).toLocaleString("fr")} km) : ${a} nuits ou plus` }, pts: -(a - f.nights) * 2, source: "editorial" });
    if (f.nights > b + 4) parts.push({ label: { en: "Long stay for one place: add a second stop", fr: "Long séjour pour un seul lieu : ajoutez une étape" }, pts: -4, source: "editorial" });
  }
  if (d.tier === "flagship") parts.push({ label: { en: "Classic honeymoon pick", fr: "Grand classique de lune de miel" }, pts: 3, source: "editorial" });
  return parts;
}

export const sumParts = (parts: ScorePart[]) => Math.max(0, Math.min(100, Math.round(parts.reduce((a, p) => a + p.pts, 0))));

/** 0 to 100: how well a destination fits what they asked for. */
export function fitScore(d: Destination, f: Partial<Filters>) {
  return sumParts(fitParts(d, f));
}

export function search(f: Filters) {
  const list = ALL.filter((d) => passes(d, f)).map((d) => ({
    d,
    score: fitScore(d, f),
    total: estimateTotal(d, f.nights, f.level),
  }));
  switch (f.sort) {
    case "cost":
      return list.sort((a, b) => a.total - b.total);
    case "flight":
      return list.sort((a, b) => a.d.flightHours - b.d.flightHours);
    case "name":
      return list.sort((a, b) => a.d.name.localeCompare(b.d.name));
    default:
      return list.sort((a, b) => b.score - a.score || a.d.flightHours - b.d.flightHours);
  }
}

function vibeVector(d: Destination) {
  return VIBES.map((v) => d.vibes[v] ?? 0);
}

export function similarity(a: Destination, b: Destination) {
  const x = vibeVector(a), y = vibeVector(b);
  const dot = x.reduce((s, v, i) => s + v * y[i], 0);
  const mag = (v: number[]) => Math.sqrt(v.reduce((s, n) => s + n * n, 0));
  return dot / (mag(x) * mag(y) || 1);
}

export type LikeBut = "cheaper" | "closer" | "quieter" | "any";

export function similar(d: Destination, mode: LikeBut = "any", n = 4) {
  return ALL.filter((o) => o.id !== d.id)
    .filter((o) => {
      if (mode === "cheaper") return o.dailyCost.mid < d.dailyCost.mid * 0.85;
      if (mode === "closer") return o.flightHours < d.flightHours - 1;
      if (mode === "quieter") return (o.vibes.remote ?? 0) > (d.vibes.remote ?? 0) || (o.vibes.nightlife ?? 0) < (d.vibes.nightlife ?? 0);
      return true;
    })
    .map((o) => ({ o, sim: similarity(d, o) }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, n);
}

export function hoursLabel(h: number) {
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  return mins ? `${whole} h ${String(mins).padStart(2, "0")}` : `${whole} h`;
}

export function timeDiffLabel(t: number, lang: Lang) {
  const abs = Math.abs(t);
  const txt = Number.isInteger(abs) ? `${abs} h` : `${Math.floor(abs)} h 30`;
  if (t === 0) return lang === "fr" ? "Même heure qu'à Paris" : "Same time as Paris";
  if (lang === "fr") return t > 0 ? `+${txt} par rapport à Paris` : `−${txt} par rapport à Paris`;
  return t > 0 ? `${txt} ahead of Paris` : `${txt} behind Paris`;
}

export const LEVEL_LABEL: Record<Level, { en: string; fr: string }> = {
  budget: { en: "Smart", fr: "Malin" },
  mid: { en: "Comfort", fr: "Confort" },
  luxury: { en: "Treat yourselves", fr: "Grand luxe" },
};
