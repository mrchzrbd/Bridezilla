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

const ROOT = join(__dirname, "..");
const LIVE = join(ROOT, "src/data/live.json");
const GALLERY = join(ROOT, "public/data/gallery.json");
const UA = "HoneymoonHub/1.0 (personal non-commercial travel planner; build-time data refresh)";

type Json = Record<string, unknown>;
const prev: Json = existsSync(LIVE) ? JSON.parse(readFileSync(LIVE, "utf8")) : {};
const prevGallery: Json = existsSync(GALLERY) ? JSON.parse(readFileSync(GALLERY, "utf8")) : {};

async function get(url: string, timeout = 15000): Promise<Response> {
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

/* ------------------------------------------------------------------- photos */

export interface Photo {
  /** 500px thumbnail; swap "/500px-" for another standard width */
  t: string;
  w: number;
  h: number;
  /** author, licence, Commons page, caption */
  a: string;
  l: string;
  p: string;
  c: string;
}
interface CommonsPage {
  title: string;
  index: number;
  imageinfo?: {
    width: number;
    height: number;
    thumburl: string;
    descriptionurl: string;
    extmetadata?: Record<string, { value: string }>;
  }[];
}
// Keep negatives few: common words in Commons page boilerplate (map, car…) would exclude everything.
const NEG = "-insect -bird -portrait -interior";
const NOT_A_PHOTO = /(\.svg|\.png|\.tif|locator|\bmap\b|flag|coat.of.arms|logo|icon|diagram|relief|interior|inside|detail|close-up|closeup|insect|bird|butterfly|moth|spider|beetle|dragonfly|\bbee\b|lizard|gecko|flower|blossom|fungus|mushroom|orchid|portrait|museum|\bcar\b|\bbus\b|locomotive|train|aircraft|airplane|airbus|boeing|coin|statue|sculpture|painting|mosaic|fresco|tram|icon|altar|tomb|ceiling|nave|organ)/i;
const strip = (html = "") => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

async function commonsSearch(q: string, cat: string, limit = 24): Promise<Photo[]> {
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6" +
    `&gsrlimit=${limit}&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap incategory:${cat} ${NEG}`)}` +
    "&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|ImageDescription&iiurlwidth=500";
  const r = await json<{ query?: { pages: Record<string, CommonsPage> } }>(url);
  return Object.values(r.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .flatMap((p) => {
      const ii = p.imageinfo?.[0];
      if (!ii || !/\/500px-/.test(ii.thumburl) || NOT_A_PHOTO.test(p.title)) return [];
      const ratio = ii.width / ii.height;
      if (ratio < 1.25 || ratio > 2.4 || ii.width < 1600) return [];
      const m = ii.extmetadata ?? {};
      return [
        {
          t: ii.thumburl.split("?")[0],
          w: ii.width,
          h: ii.height,
          a: strip(m.Artist?.value).slice(0, 60) || "Wikimedia Commons",
          l: strip(m.LicenseShortName?.value) || "see source",
          p: ii.descriptionurl,
          c: strip(m.ImageDescription?.value).slice(0, 140),
        },
      ];
    });
}

/** Search terms for a place: its Wikipedia title, its own name, then highlights. */
function queries(d: Destination) {
  const wiki = d.wiki.replace(/\s*\(.*\)/, "");
  const first = d.name.split(/[&,(]/)[0].trim();
  const clean = (x: string) => x.replace(/[,"()&]/g, " ").replace(/\s+/g, " ").trim();
  const qs = [clean(wiki), clean(first)];
  if (d.highlights?.[0]) qs.push(clean(`${d.highlights[0].split(/[(,]/)[0]} ${d.country.replace(/^France \((.*)\)$/, "$1")}`));
  return [...new Set(qs)];
}

const photoErrors: string[] = [];
async function photosFor(d: Destination): Promise<Photo[]> {
  const seen = new Set<string>();
  const out: Photo[] = [];
  const push = (list: Photo[]) => {
    for (const p of list) {
      // skip near duplicates ("Foo 01.jpg", "Foo 02.jpg")
      const key = p.t.replace(/[_\s-]*\d+(\.\w+)$/, "$1").replace(/.*\//, "");
      if (seen.has(p.t) || seen.has(key)) continue;
      seen.add(p.t);
      seen.add(key);
      out.push(p);
    }
  };
  for (const q of queries(d)) {
    if (out.length >= 8) break;
    try {
      push(await commonsSearch(q, "Quality_images"));
    } catch (e) {
      photoErrors.push(`${d.id}: ${e}`);
    }
  }
  if (out.length < 4) {
    for (const q of queries(d)) {
      try {
        push(await commonsSearch(q, "Featured_pictures_on_Wikimedia_Commons"));
        push(await commonsSearch(q, "Valued_images_sorted_by_promotion_date"));
      } catch {
        /* next */
      }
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

async function step<T>(name: string, fn: () => Promise<T>, keep: unknown): Promise<{ value: T | unknown; ok: boolean; at: string | null; error?: string }> {
  const t0 = Date.now();
  try {
    const value = await fn();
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
  if (process.env.SKIP_DATA === "1") return console.log("SKIP_DATA=1, keeping data files");
  const prevMeta = (prev.meta ?? {}) as Record<string, { at: string | null; ok: boolean }>;
  const at = (k: string, s: { ok: boolean; at: string | null; error?: string }) => ({ ok: s.ok, at: s.at ?? prevMeta[k]?.at ?? null, ...(s.error ? { error: s.error } : {}) });

  const c = await step("climate", climate, prev.climate ? { data: prev.climate, period: prev.climatePeriod } : null);
  const g = await step(
    "photos",
    async () => {
      await commonsSearch('"Eiffel Tower"', "Quality_images", 1); // preflight
      // one at a time: Wikimedia asks API clients not to run requests in parallel
      const res = await pool(ALL, 1, async (d) => [d.id, await photosFor(d)] as const);
      const got = res.filter(([, p]) => p.length);
      console.log(`  photos for ${got.length}/${ALL.length} places`);
      if (got.length < ALL.length / 2) throw new Error(`only ${got.length} places got photos; ${photoErrors.length} errors, first: ${photoErrors[0] ?? "none"}`);
      return Object.fromEntries(res);
    },
    Object.keys(prevGallery).length ? prevGallery : null,
  );
  const p = await step("prices", prices, prev.prices ?? null);
  const v = await step("visa", visaDate, prev.visaDate ?? null);
  const a = await step("advisories", advisories, prev.advisories ?? null);

  const climateRes = (c.value ?? { data: {}, period: "" }) as { data: Json; period: string };
  const gallery = (g.value ?? {}) as Record<string, Photo[]>;
  // merge: keep previous photos for places that got none this time
  for (const [id, list] of Object.entries(prevGallery)) if (!gallery[id]?.length) gallery[id] = list as Photo[];

  const live = {
    meta: {
      generatedAt: new Date().toISOString(),
      climate: at("climate", c),
      photos: at("photos", g),
      prices: at("prices", p),
      visa: at("visa", v),
      advisories: at("advisories", a),
    },
    climatePeriod: climateRes.period,
    climate: climateRes.data,
    hero: Object.fromEntries(Object.entries(gallery).filter(([, l]) => l.length).map(([id, l]) => [id, l[0]])),
    prices: p.value ?? {},
    visaDate: v.value ?? null,
    advisories: a.value ?? {},
  };
  mkdirSync(dirname(GALLERY), { recursive: true });
  writeFileSync(LIVE, JSON.stringify(live));
  writeFileSync(GALLERY, JSON.stringify(gallery));
  console.log(`wrote ${LIVE} and ${GALLERY}`);
}

main().catch((e) => {
  // Never break the build over data: the app has fallbacks.
  console.warn("data refresh failed:", e);
});
