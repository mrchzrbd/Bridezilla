/**
 * Data pipeline. Runs before every build on Vercel (npm "prebuild") and writes
 * src/data/live.json (small, shipped with the app) and public/data/gallery.json
 * (photo galleries, loaded on demand).
 *
 * Sources, all free and keyless:
 *  - Climate: NASA POWER monthly climatology (25-year averages, 2001-2025)
 *  - Photos: Wikimedia Commons "Quality images" and "Featured pictures", with
 *    author and licence for each photo
 *  - Price levels: World Bank PPP conversion factor / exchange rate
 *  - Visa dataset date: Passport Index dataset on GitHub
 *  - Travel advice: France Diplomatie country pages (checked to exist)
 *
 * Every source is optional: if one fails, the previous file is kept for that
 * part and the app falls back to its editorial data. Set SKIP_DATA=1 to skip.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { ALL } from "../src/data/destinations";
import { ADVISORY_SLUG } from "../src/data/advisory";
import type { Destination } from "../src/data/types";
import { HERO_FILES } from "../src/data/heroes";
import { commonsFiles, commonsSearch, placeQueries as queries, rankPhotos, setFetcher, type Photo } from "../src/lib/commons";

const photoErrors: string[] = [];
let photoStreak = 0; // consecutive failed requests
let photoDeadline = 0;
let photoNote = "";

const ROOT = join(__dirname, "..");
const BY_ALL = Object.fromEntries(ALL.map((d) => [d.id, d]));
const LIVE = join(ROOT, "src/data/live.json");
const GALLERY = join(ROOT, "public/data/gallery.json");
const HEROES = join(ROOT, "public/data/heroes.json");
const UA = "HoneymoonHub/1.0 (personal non-commercial travel planner; build-time data refresh)";

type Json = Record<string, unknown>;
const prev: Json = existsSync(LIVE) ? JSON.parse(readFileSync(LIVE, "utf8")) : {};
const prevGallery: Json = existsSync(GALLERY) ? JSON.parse(readFileSync(GALLERY, "utf8")) : {};

async function get(url: string, timeout = 10000): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    return await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: ctl.signal, redirect: "follow" });
  } finally {
    clearTimeout(t);
  }
}
async function json<T>(url: string, tries = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await get(url);
      if (r.status === 429 || r.status >= 500) {
        const wait = Number(r.headers.get("retry-after")) || 0;
        if (wait) await new Promise((res) => setTimeout(res, Math.min(wait, 20) * 1000));
        throw new Error(`${new URL(url).host} answered ${r.status}`);
      }
      if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
      return (await r.json()) as T;
    } catch (e) {
      last = e;
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
    }
  }
  throw last;
}
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}
const r1 = (n: number) => Math.round(n * 10) / 10;
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/* ------------------------------------------------------------------ climate */

interface Power {
  properties: { parameter: Record<string, Record<string, number>> };
  header: { range?: string };
}
async function climate() {
  const out: Record<string, { hi: number[]; lo: number[]; rain: number[]; hum: number[]; cloud: number[] }> = {};
  let range = "";
  await json(`https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M_MAX&community=RE&longitude=2.35&latitude=48.85&format=JSON`, 1); // preflight
  await pool(ALL, 4, async (d) => {
    try {
      const p = await json<Power>(
        `https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M_MAX,T2M_MIN,PRECTOTCORR,RH2M,CLOUD_AMT&community=RE&longitude=${d.lon}&latitude=${d.lat}&format=JSON`,
      );
      const v = p.properties.parameter;
      const m = (k: string) => MONTHS.map((x) => v[k]?.[x] ?? -999);
      if (m("T2M_MAX").some((x) => x <= -999)) return;
      out[d.id] = {
        hi: m("T2M_MAX").map(r1),
        lo: m("T2M_MIN").map(r1),
        rain: m("PRECTOTCORR").map((x, i) => Math.round(x * DAYS[i])),
        hum: m("RH2M").map(Math.round),
        cloud: m("CLOUD_AMT").map(Math.round),
      };
      range ||= p.header.range ?? "";
    } catch (e) {
      console.warn(`climate ${d.id}: ${e}`);
    }
  });
  const period = range.match(/\((.*)\)/)?.[1] ?? range;
  return { data: out, period };
}

/**
 * NASA's 50 km grid runs warm on islands and coasts (Bali shows 35° highs in
 * December; stations say 31°). Open-Meteo's ERA5-Land reanalysis is ~9 km and
 * much closer, so daytime highs and lows come from its last full year.
 * One place every 3 s keeps us inside Open-Meteo's free limits.
 */
async function temps() {
  const y = new Date().getUTCFullYear() - 1;
  const out: Record<string, { hi: number[]; lo: number[] }> = {};
  const stop = Date.now() + BUDGET.temps - 20_000;
  let fails = 0;
  for (const d of ALL) {
    if (Date.now() > stop || fails >= 4) break;
    try {
      const a = await json<{ daily: { time: string[]; temperature_2m_max: (number | null)[]; temperature_2m_min: (number | null)[] } }>(
        `https://archive-api.open-meteo.com/v1/archive?latitude=${d.lat}&longitude=${d.lon}&start_date=${y}-01-01&end_date=${y}-12-31&daily=temperature_2m_max,temperature_2m_min&timezone=auto`,
      );
      const acc = Array.from({ length: 12 }, () => ({ hi: 0, lo: 0, n: 0 }));
      a.daily.time.forEach((t, i) => {
        const hi = a.daily.temperature_2m_max[i], lo = a.daily.temperature_2m_min[i];
        if (hi == null || lo == null) return;
        const c = acc[Number(t.slice(5, 7)) - 1];
        c.hi += hi; c.lo += lo; c.n++;
      });
      if (acc.every((c) => c.n > 20)) out[d.id] = { hi: acc.map((c) => r1(c.hi / c.n)), lo: acc.map((c) => r1(c.lo / c.n)) };
      fails = 0;
    } catch (e) {
      fails++;
      console.warn(`temps ${d.id}: ${e}`);
      if (String(e).includes("429")) break; // over the free limit: keep NASA for the rest
    }
    await new Promise((res) => setTimeout(res, 3000));
  }
  if (!Object.keys(out).length) throw new Error("no place answered");
  return { data: out, year: String(y) };
}

/* ------------------------------------------------------------------- photos */

async function photosFor(d: Destination): Promise<Photo[]> {
  const seen = new Set<string>();
  const out: Photo[] = [];
  const push = (list: Photo[]) => {
    for (const p of list) {
      // skip near duplicates ("Foo 01.jpg", "Foo 02.jpg")
      // "Kuta Beach, Bali, 20220825 1334 0839.jpg" and "... 1336 0840.jpg" count as one
      const key = decodeURIComponent(p.t.replace(/.*\//, "")).replace(/^\d+px-/, "").replace(/\.\w+$/, "").replace(/[\d_,.()\s-]+/g, " ").trim().toLowerCase();
      if (seen.has(p.t) || seen.has(key)) continue;
      seen.add(p.t);
      seen.add(key);
      out.push(p);
    }
  };
  for (const { q, cat } of queries(d)) {
    if (out.length >= 8 || photoStreak >= 6 || Date.now() > photoDeadline) break;
    try {
      push(await commonsSearch(q, cat));
      await new Promise((res) => setTimeout(res, 1200)); // stay polite: Commons answers 429 to bursts
      photoStreak = 0;
    } catch (e) {
      photoErrors.push(`${d.id}: ${e}`);
      photoStreak++;
    }
  }
  return out.slice(0, 8);
}

/* ------------------------------------------------------------- price levels */

type WB = [unknown, { country: { id: string }; date: string; value: number | null }[] | null];
async function prices() {
  const codes = [...new Set(["FR", ...ALL.map((d) => d.countryCode)])].join(";");
  // ask for every country: one unknown code (Taiwan, territories) makes a filtered request fail
  const [ppp, fx] = await Promise.all([
    json<WB>(`https://api.worldbank.org/v2/country/all/indicator/PA.NUS.PPP?format=json&mrnev=1&per_page=400`),
    json<WB>(`https://api.worldbank.org/v2/country/all/indicator/PA.NUS.FCRF?format=json&mrnev=1&per_page=400`),
  ]);
  const P = new Map((ppp[1] ?? []).filter((x) => x.value).map((x) => [x.country.id, x]));
  const F = new Map((fx[1] ?? []).filter((x) => x.value).map((x) => [x.country.id, x]));
  // Euro area: World Bank leaves the exchange rate empty for some members; the euro rate is shared.
  const eur = F.get("FR") ?? [...F.values()].find((x) => ["DE", "IT", "ES", "GR", "PT"].includes(x.country.id));
  const ratio = (cc: string) => {
    const p = P.get(cc);
    const f = F.get(cc) ?? (EURO.has(cc) ? eur : undefined);
    return p && f ? p.value! / f.value! : null;
  };
  const fr = ratio("FR");
  if (!fr) throw new Error("no France baseline");
  const out: Record<string, { level: number; year: string }> = {};
  for (const cc of codes.split(";")) {
    const r = ratio(cc);
    if (r) out[cc] = { level: Math.round((r / fr) * 100) / 100, year: P.get(cc)!.date };
  }
  return out;
}
const EURO = new Set(["FR", "GR", "IT", "PT", "ES", "HR", "MT", "AT", "SI", "FI", "IE", "ME"]);

/* ------------------------------------------------------- visa and advisories */

async function visaDate() {
  const c = await json<{ commit: { committer: { date: string } } }[]>(
    "https://api.github.com/repos/ilyankou/passport-index-dataset/commits?path=passport-index-tidy-iso2.csv&per_page=1",
  );
  return c[0]?.commit.committer.date.slice(0, 10) ?? null;
}

async function advisories() {
  const out: Record<string, { slug: string; ok: boolean }> = {};
  const list = Object.entries(ADVISORY_SLUG).filter(([, s]) => s);
  await pool(list, 3, async ([cc, slug]) => {
    try {
      const r = await get(`https://www.diplomatie.gouv.fr/fr/information-par-pays/${slug}/dernieres-minutes-et-alertes`, 12000);
      out[cc] = { slug: slug!, ok: r.ok };
    } catch {
      out[cc] = { slug: slug!, ok: false };
    }
  });
  if (!Object.values(out).some((x) => x.ok)) throw new Error("no page answered");
  return out;
}

/* --------------------------------------------------------------------- main */

/** Each source gets a time budget so a slow API can never stall the deploy. */
const BUDGET: Record<string, number> = { climate: 180_000, photos: 600_000, temps: 360_000, prices: 60_000, visa: 30_000, advisories: 90_000 };
function withBudget<T>(name: string, p: Promise<T>): Promise<T> {
  const ms = BUDGET[name] ?? 60_000;
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`took longer than ${ms / 1000}s`)), ms).unref())]);
}

async function step<T>(name: string, fn: () => Promise<T>, keep: unknown): Promise<{ value: T | unknown; ok: boolean; at: string | null; error?: string }> {
  const t0 = Date.now();
  try {
    const value = await withBudget(name, fn());
    const empty = value == null || (typeof value === "object" && !Object.keys(value as object).length);
    if (empty) throw new Error("empty result");
    console.log(`✓ ${name} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    return { value, ok: true, at: new Date().toISOString() };
  } catch (e) {
    console.warn(`✗ ${name}: ${e} (keeping previous data)`);
    return { value: keep, ok: false, at: null, error: String(e).slice(0, 160) };
  }
}

async function main() {
  setFetcher((url) => json(url));
  if (process.env.SKIP_DATA === "1") return console.log("SKIP_DATA=1, keeping data files");
  const prevMeta = (prev.meta ?? {}) as Record<string, { at: string | null; ok: boolean }>;
  const at = (k: string, s: { ok: boolean; at: string | null; error?: string }) => ({ ok: s.ok, at: s.at ?? prevMeta[k]?.at ?? null, ...(s.error ? { error: s.error } : {}) });

  const c = await step("climate", climate, prev.climate ? { data: prev.climate, period: prev.climatePeriod } : null);
  const g = await step(
    "photos",
    async () => {
      photoDeadline = Date.now() + BUDGET.photos - 30_000;
      // Build on what the live site already has: each deploy curates the places still missing.
      const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
      if (host) {
        try {
          const r = await get(`https://${host}/data/gallery.json`);
          if (r.ok) Object.assign(prevGallery, await r.json());
        } catch {
          /* first deploy */
        }
      }
      // places whose earlier photos were judged wrong by hand are searched again
      const REDO = new Set(["norway"]);
      const have = (id: string) => !REDO.has(id) && ((prevGallery[id] as Photo[] | undefined)?.length ?? 0) >= 4;
      await commonsSearch("Eiffel Tower Paris", "Quality_images", 1); // preflight
      // one at a time: Wikimedia asks API clients not to run requests in parallel
      const res = await pool(ALL, 1, async (d) => [d.id, rankPhotos(d, have(d.id) ? (prevGallery[d.id] as Photo[]) : await photosFor(d))] as const);
      const got = res.filter(([, p]) => p.length);
      console.log(`  photos for ${got.length}/${ALL.length} places`);
      photoNote = `${got.length} places; ${photoErrors.length} failed requests${photoErrors[0] ? `, first: ${photoErrors[0].slice(0, 100)}` : ""}`;
      if (!got.length) throw new Error(photoNote);
      return Object.fromEntries(res.filter(([, p]) => p.length));
    },
    Object.keys(prevGallery).length ? prevGallery : null,
  );
  // hand-picked hero photos (src/data/heroes.ts): only their author, licence and size are fetched
  const prevHeroes: Record<string, Photo> = existsSync(HEROES) ? JSON.parse(readFileSync(HEROES, "utf8")) : {};
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (host) {
    try {
      const r = await get(`https://${host}/data/heroes.json`);
      if (r.ok) Object.assign(prevHeroes, await r.json());
    } catch {
      /* first deploy with heroes */
    }
  }
  const h = await step(
    "heroes",
    async () => {
      const files = await commonsFiles(Object.values(HERO_FILES));
      const out: Record<string, Photo> = {};
      for (const [id, f] of Object.entries(HERO_FILES)) if (files[f]) out[id] = files[f];
      if (!Object.keys(out).length) throw new Error("no hero answered");
      console.log(`  heroes for ${Object.keys(out).length}/${Object.keys(HERO_FILES).length} places`);
      return out;
    },
    Object.keys(prevHeroes).length ? prevHeroes : null,
  );
  // a pick that did not answer this time keeps last deploy's record
  const heroes = { ...prevHeroes, ...((h.value ?? {}) as Record<string, Photo>) };
  for (const id of Object.keys(heroes)) if (!HERO_FILES[id]) delete heroes[id];
  const t = process.env.SKIP_TEMPS === "1" ? { value: null, ok: false, at: null } : await step("temps", temps, prev.temps ? { data: prev.temps, year: prev.tempsYear } : null);
  const p = await step("prices", prices, prev.prices ?? null);
  const v = await step("visa", visaDate, prev.visaDate ?? null);
  const a = await step("advisories", advisories, prev.advisories ?? null);

  const climateRes = (c.value ?? { data: {}, period: "" }) as { data: Json; period: string };
  const tempsRes = (t.value ?? { data: {}, year: "" }) as { data: Record<string, { hi: number[]; lo: number[] }>; year: string };
  const gallery = (g.value ?? {}) as Record<string, Photo[]>;
  // merge: keep previous photos for places that got none this time
  for (const [id, list] of Object.entries(prevGallery)) if (!gallery[id]?.length && BY_ALL[id]) gallery[id] = rankPhotos(BY_ALL[id], list as Photo[]);

  const live = {
    meta: {
      generatedAt: new Date().toISOString(),
      climate: at("climate", c),
      temps: at("temps", t),
      photos: { ...at("photos", g), note: photoNote },
      heroes: at("heroes", h),
      prices: at("prices", p),
      visa: at("visa", v),
      advisories: at("advisories", a),
    },
    climatePeriod: climateRes.period,
    climate: climateRes.data,
    temps: tempsRes.data,
    tempsYear: tempsRes.year,
    hero: { ...Object.fromEntries(Object.entries(gallery).filter(([, l]) => l.length).map(([id, l]) => [id, l[0]])), ...heroes },
    prices: p.value ?? {},
    visaDate: v.value ?? null,
    advisories: a.value ?? {},
  };
  mkdirSync(dirname(GALLERY), { recursive: true });
  writeFileSync(LIVE, JSON.stringify(live));
  // the hand-picked hero leads each gallery too
  for (const [id, ph] of Object.entries(heroes)) gallery[id] = [ph, ...(gallery[id] ?? []).filter((x) => x.t !== ph.t)];
  writeFileSync(GALLERY, JSON.stringify(gallery));
  writeFileSync(HEROES, JSON.stringify(heroes));
  console.log(`wrote ${LIVE} and ${GALLERY}`);
}

main()
  .catch((e) => {
    // Never break the build over data: the app has fallbacks.
    console.warn("data refresh failed:", e);
  })
  .finally(() => process.exit(0)); // don't wait for requests left running past their budget
