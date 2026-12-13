import { ALL } from "@/data/destinations";
import { VIBES, type Destination, type Level, type Region, type Vibe } from "@/data/types";
import type { Lang } from "./model";

export type MonthRating = "great" | "fine" | "avoid";

export function monthRating(d: Destination, month: number): MonthRating {
  if (d.bestMonths.includes(month)) return "great";
  if (d.okMonths.includes(month)) return "fine";
  return "avoid";
}

export function flightPerPerson(d: Destination, level: Level) {
  const [lo, hi] = d.flightCost;
  if (level === "budget") return lo;
  if (level === "luxury") return hi;
  return Math.round((lo + hi) / 2);
}

/** Estimated total for the couple: stay, food, activities, local transport and 2 return flights. */
export function estimateTotal(d: Destination, nights: number, level: Level) {
  return nights * d.dailyCost[level] + 2 * flightPerPerson(d, level);
}

/** The most comfortable level that fits the budget, or null. */
export function bestLevelFor(d: Destination, nights: number, budget: number): Level | null {
  for (const l of ["luxury", "mid", "budget"] as Level[]) if (estimateTotal(d, nights, l) <= budget) return l;
  return null;
}

import { NAME_FR } from "@/data/fr";

export function dname(d: Destination, lang: Lang) {
  return (lang === "fr" && NAME_FR[d.id]) || d.name;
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

/** 0 to 100: how well a destination fits what they asked for. */
export function fitScore(d: Destination, f: Partial<Filters>) {
  let s = 50;
  const vibes = f.vibes ?? [];
  if (vibes.length) s += (vibes.reduce((a, v) => a + (d.vibes[v] ?? 0), 0) / vibes.length) * 8 - 20;
  else s += (d.vibes.romance ?? 2) * 3;
  if (f.month) {
    const r = monthRating(d, f.month);
    s += r === "great" ? 20 : r === "fine" ? 4 : -25;
  }
  if (f.budget != null && f.nights) {
    const lvl = bestLevelFor(d, f.nights, f.budget);
    s += lvl === "luxury" ? 12 : lvl === "mid" ? 8 : lvl === "budget" ? 2 : -30;
  }
  if (f.nights) {
    const [a, b] = d.idealNights;
    if (f.nights < a) s -= (a - f.nights) * 2;
    if (f.nights > b + 4) s -= 4;
  }
  if (d.tier === "flagship") s += 3;
  return Math.max(0, Math.min(100, Math.round(s)));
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
