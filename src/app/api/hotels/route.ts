import { BY_ID } from "@/data/destinations";
import { areaHotels } from "@/lib/hotels";
import { cached, fail } from "@/lib/server";

export const maxDuration = 30;

/** Live hotels for a destination, one group per guide area (Tripadvisor via Xotelo, located with Wikidata). */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("dest") ?? "";
  const d = BY_ID[id];
  if (!d) return fail("unknown destination", 400);
  const home: [number, number] = d.photoAt ?? [d.lat, d.lon];
  try {
    const areas = await Promise.all(d.guidePages.slice(0, 3).map((p, i) => areaHotels(p, i === 0 ? home : [d.lat, d.lon])));
    const found = areas.filter((a) => a.hotels.length);
    if (!found.length) return cached({ source: "Tripadvisor via Xotelo", areas: [] }, 3600);
    return cached({ source: "Tripadvisor via Xotelo", areas: found }, 86400);
  } catch (e) {
    return fail(String(e));
  }
}
