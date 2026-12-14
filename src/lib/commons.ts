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
export function placeQueries(d: Destination) {
  const wiki = d.wiki.replace(/\s*\(.*\)/, "");
  const first = d.name.split(/[&,(]/)[0].trim();
  const clean = (x: string) => x.replace(/[,"()&]/g, " ").replace(/\s+/g, " ").trim();
  const qs = [clean(wiki), clean(first)];
  if (d.highlights?.[0]) qs.push(clean(`${d.highlights[0].split(/[(,]/)[0]} ${d.country.replace(/^France \((.*)\)$/, "$1")}`));
  return [...new Set(qs)];
}

const photoErrors: string[] = [];
