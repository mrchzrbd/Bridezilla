/**
 * Wikimedia Commons photo search, shared by the build-time refresh and the
 * live /api/photo fallback. Only community-reviewed "Quality images" (and
 * Featured pictures as a fallback), landscape, large, never maps or logos.
 */
import type { Destination } from "@/data/types";

type GetJson = <T>(url: string) => Promise<T>;
let getJson: GetJson = async (url) => {
  const r = await fetch(url, { headers: { "User-Agent": "HoneymoonHub/1.0 (personal non-commercial travel planner)", Accept: "application/json" } });
  if (!r.ok) throw new Error(`commons answered ${r.status}`);
  return r.json();
};
/** Let the build script plug in its retrying fetch. */
export const setFetcher = (f: GetJson) => (getJson = f);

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

export async function commonsSearch(q: string, cat: string, limit = 24): Promise<Photo[]> {
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6" +
    `&gsrlimit=${limit}&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap incategory:${cat} ${NEG}`)}` +
    "&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|ImageDescription&iiurlwidth=500";
  const r = await getJson<{ query?: { pages: Record<string, CommonsPage> } }>(url);
  return Object.values(r.query?.pages ?? {})
    .sort((a, b) => a.index - b.index)
    .flatMap((p) => {
      const ii = p.imageinfo?.[0];
      if (!ii || !/\/500px-/.test(ii.thumburl) || NOT_A_PHOTO.test(p.title)) return [];
      const caption = strip(ii.extmetadata?.ImageDescription?.value);
      if (NOT_A_VIEW.test(`${p.title} ${caption}`)) return [];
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

/** Photo records for named Commons files (the hand-picked heroes), 50 per request. */
export async function commonsFiles(files: string[]): Promise<Record<string, Photo>> {
  const out: Record<string, Photo> = {};
  for (let i = 0; i < files.length; i += 25) {
    if (i) await new Promise((res) => setTimeout(res, 3000)); // Commons answers 429 to bursts from shared build IPs
    const batch = files.slice(i, i + 25);
    // asked through Wikipedia, which serves Commons files too and is less strict with build servers
    const url =
      "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=1" +
      `&titles=${encodeURIComponent(batch.map((f) => `File:${f}`).join("|"))}` +
      "&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|ImageDescription&iiurlwidth=500";
    const r = await getJson<{ query?: { pages: Record<string, CommonsPage>; normalized?: { from: string; to: string }[] } }>(url);
    const back = new Map((r.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const p of Object.values(r.query?.pages ?? {})) {
      const ii = p.imageinfo?.[0];
      if (!ii?.thumburl) continue;
      const m = ii.extmetadata ?? {};
      const file = (back.get(p.title) ?? p.title).replace(/^File:/, "");
      out[file] = {
        // small originals come back unscaled: keep the original then
        t: ii.thumburl.split("?")[0],
        w: ii.width,
        h: ii.height,
        a: strip(m.Artist?.value).slice(0, 60) || "Wikimedia Commons",
        l: strip(m.LicenseShortName?.value) || "see source",
        p: ii.descriptionurl,
        c: strip(m.ImageDescription?.value).slice(0, 140),
      };
    }
  }
  return out;
}

/** Specimens, ships, artworks and close-ups that slip past the title filter. */
const NOT_A_VIEW = /(shell of own collection|specimen|MHNT|\btest\b|\b[A-Z][a-z]+ [a-z]{4,} \(|IMO \d|\bMV\b|ferry|yacht|polizia|police|accademia|gallerie|\binv\.|parish church|memorial|cemetery|graffiti|sign(s|post)?\b|road sign|strada|fossil|barnacle|urchin|elephant|terrapin|cross vault|crucifix|ports? authority|\btit\b|snake)/i;

export interface PhotoQuery { q: string; cat: string }

const SCENIC = /\b(view|views|vista|panorama|panoramic|beach|coast|coastline|bay|cove|lagoon|sunset|sunrise|skyline|harbou?r|island|islands|lake|mountain|mountains|peak|valley|village|old town|terraces?|cliffs?|sea|ocean|fjord|waterfall|landscape|seen from|aerial|dunes?|desert|rice|reef|atoll|caldera|bridge)\b/i;
const DULL = /\b(vault|crucifix|cross|authority|office|station|building|facade|façade|door|window|altar|stairs|street|road|parking|hotel|apartment|tower block|construction|detail|inside|interior|chapel|church|cathedral|basilica|monument to|plaque|tomb|ship|cruise|vessel|trawler|ferry|boats?|kayaks?|school|bell|knocker|pediment|airport|lamp|shadow|tuff|pyroclastic|outcrop(ping)?|rock sample|museum|statue|sculpture|painting|papilio|butterfly|insect|beehives?|ape|car|bus|train station|fortress gate|summit cross)\b/i;

const VEHICLE = /\b(ship|cruise|vessel|trawler|ferry|yacht|tanker|tugboat|aircraft|airliner|boeing|airbus|locomotive|car|bus|truck|captured in)\b/;

/** Order a place's photos so the first one is a wide, recognisable view of that place. */
export function rankPhotos(d: Destination, list: Photo[]): Photo[] {
  const words = [d.name, d.wiki, ...(d.highlights ?? [])]
    .join(" ")
    .toLowerCase()
    .split(/[^a-zà-ÿ]+/)
    .filter((w) => w.length > 3 && !["the", "and", "islands", "coast"].includes(w));
  const score = (p: Photo) => {
    const text = `${decodeURIComponent(p.t.replace(/.*\//, ""))} ${p.c}`.toLowerCase();
    let s = 0;
    if (SCENIC.test(text)) s += 3;
    if (DULL.test(text)) s -= 4;
    // ships, planes and cars are never the view of a place, however scenic the caption
    if (VEHICLE.test(text)) s -= 10;
    s += Math.min(3, words.filter((w) => text.includes(w)).length);
    const r = p.w / p.h;
    if (r >= 1.4 && r <= 1.9) s += 1;
    return s;
  };
  const ranked = list.map((p, i) => ({ p, s: score(p) - i * 0.05 })).sort((a, b) => b.s - a.s);
  // Keep the gallery to real views of the place: drop details, vehicles and objects once enough good ones remain.
  const good = ranked.filter((x) => x.s >= 0);
  // too few good ones: keep the so-so ones too, but never a vehicle
  return (good.length >= 3 ? good : ranked.filter((x) => x.s > -6)).map((x) => x.p);
}

/**
 * Search plan for a place, best first. Every query is pinned to the place's
 * coordinates with nearcoord, so a "Bali" search can't return shells in a
 * museum or a "Maldives" search a ferry in Scotland.
 */
export function placeQueries(d: Destination): PhotoQuery[] {
  const clean = (x: string) => x.replace(/[,"()&]/g, " ").replace(/\s+/g, " ").trim();
  const name = clean(d.name.split(/[&,(]/)[0]);
  const wiki = clean(d.wiki.replace(/\s*\(.*\)/, "").split(",")[0]);
  const [lat, lon] = d.photoAt ?? [d.lat, d.lon];
  const near = (km: number) => `nearcoord:${km}km,${lat},${lon}`;
  const QI = "Quality_images";
  const FP = "Featured_pictures_on_Wikimedia_Commons";
  return [
    { q: `${name} ${near(60)}`, cat: QI },
    ...(wiki !== name ? [{ q: `${wiki} ${near(60)}`, cat: QI }] : []),
    { q: near(30), cat: QI },
    { q: near(150), cat: QI },
    { q: near(150), cat: FP },
  ];
}
