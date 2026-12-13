import { cached, fail, num, UA } from "@/lib/server";

const MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const KINDS: Record<string, string> = {
  cafe: '["amenity"="cafe"]',
  restaurant: '["amenity"="restaurant"]',
  bar: '["amenity"~"^(bar|pub)$"]',
  viewpoint: '["tourism"="viewpoint"]',
  beach: '["natural"="beach"]',
  icecream: '["amenity"="ice_cream"]',
  bakery: '["shop"="bakery"]',
  market: '["amenity"="marketplace"]',
  spa: '["leisure"~"^(spa|sauna)$"]',
  shop: '["shop"~"^(gift|jewelry|clothes|boutique|art|craft|wine|deli)$"]',
};

interface El { id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }

/** Nearby spots from OpenStreetMap (ODbL), tried across public Overpass mirrors. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const lat = num(sp.get("lat"), -90, 90);
  const lon = num(sp.get("lon"), -180, 180);
  const kind = sp.get("kind") ?? "cafe";
  const radius = num(sp.get("radius"), 200, 8000) ?? 2500;
  if (lat == null || lon == null || !KINDS[kind]) return fail("lat, lon and a known kind are required", 400);
  const q = `[out:json][timeout:20];(node${KINDS[kind]}(around:${radius},${lat},${lon});way${KINDS[kind]}(around:${radius},${lat},${lon}););out center 60;`;
  let lastErr = "";
  for (const m of MIRRORS) {
    try {
      const r = await fetch(m, {
        method: "POST",
        body: "data=" + encodeURIComponent(q),
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
        next: { revalidate: 86400 * 3 },
        signal: AbortSignal.timeout(15000),
      });
      if (!r.ok) { lastErr = `${new URL(m).host} ${r.status}`; continue; }
      const j = (await r.json()) as { elements: El[] };
      const places = j.elements
        .map((e) => ({
          id: `${e.type}/${e.id}`,
          name: e.tags?.name ?? e.tags?.["name:en"] ?? "",
          lat: e.lat ?? e.center?.lat,
          lon: e.lon ?? e.center?.lon,
          cuisine: e.tags?.cuisine?.replace(/;/g, ", "),
          website: e.tags?.website ?? e.tags?.["contact:website"],
          hours: e.tags?.opening_hours,
          outdoor: e.tags?.outdoor_seating === "yes",
        }))
        .filter((p) => p.name && p.lat != null);
      return cached({ source: "OpenStreetMap contributors", kind, places }, 86400 * 3);
    } catch (e) {
      lastErr = String(e);
    }
  }
  return fail(`Map data is busy right now (${lastErr}). Try again in a minute.`, 503);
}
