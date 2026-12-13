import { DESTINATIONS } from "@/data/destinations";
import { VIBES, type Destination, type Level, type Region, type Vibe } from "@/data/types";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const WEDDING_DATE = "2027-07-17";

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
  for (const l of ["luxury", "mid", "budget"] as Level[]) {
    if (estimateTotal(d, nights, l) <= budget) return l;
  }
  return null;
}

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
  activity: string;
  stayType: string;
  sort: "match" | "cost" | "flight" | "name";
}

export const DEFAULT_FILTERS: Filters = {
  q: "",
  vibes: [],
  regions: [],
  scope: "any",
  budget: null,
  level: "mid",
  month: null,
  nights: 10,
  maxFlight: null,
  directOnly: false,
  activity: "",
  stayType: "",
  sort: "match",
};

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function haystack(d: Destination) {
  return norm(
    [
      d.name, d.country, d.region, d.tagline, d.description,
      ...d.highlights, ...d.activities, ...d.stayTypes, ...d.foods, ...d.shopping,
    ].join(" "),
  );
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
  if (f.activity && !norm(d.activities.join(" ")).includes(norm(f.activity))) return false;
  if (f.stayType && !norm(d.stayTypes.join(" ")).includes(norm(f.stayType))) return false;
  return true;
}

export function matchScore(d: Destination, f: Partial<Filters>) {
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
  return Math.max(0, Math.min(100, Math.round(s)));
}

export function search(f: Filters) {
  const list = DESTINATIONS.filter((d) => passes(d, f)).map((d) => ({
    d,
    score: matchScore(d, f),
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
      return list.sort((a, b) => b.score - a.score);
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
  return DESTINATIONS.filter((o) => o.id !== d.id)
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

export const eur = (n: number) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

export function daysUntil(iso: string) {
  const ms = new Date(iso + "T00:00:00").getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}

export function hoursLabel(h: number) {
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  return mins ? `${whole}h${String(mins).padStart(2, "0")}` : `${whole}h`;
}

export function timeDiffLabel(t: number) {
  if (t === 0) return "Same time as Paris";
  const abs = Math.abs(t);
  const txt = Number.isInteger(abs) ? `${abs}h` : `${Math.floor(abs)}h30`;
  return t > 0 ? `${txt} ahead of Paris` : `${txt} behind Paris`;
}

export const ALL_ACTIVITIES = Array.from(
  new Set(DESTINATIONS.flatMap((d) => d.activities)),
).sort();
export const ALL_STAY_TYPES = Array.from(
  new Set(DESTINATIONS.flatMap((d) => d.stayTypes)),
).sort();
