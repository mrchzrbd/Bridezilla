import { areaHotels } from "@/lib/hotels";
import { cached, fail, placeFromQuery } from "@/lib/server";

export const maxDuration = 30;

/** Live hotels for a destination, one group per guide area (Tripadvisor via Xotelo, located with Wikidata). */
export async function GET(req: Request) {
  const d = await placeFromQuery(new URL(req.url).searchParams);
  if (!d) return fail("unknown place", 400);
  try {
    const areas = await Promise.all(d.pages.slice(0, 4).map((p, i) => areaHotels(p, d.pts?.[i] ?? (i === 0 ? d.home : [d.lat, d.lon]))));
    const found = areas.filter((a) => a.hotels.length);
    if (!found.length) return cached({ source: "Tripadvisor via Xotelo", areas: [] }, 3600);
    return cached({ source: "Tripadvisor via Xotelo", areas: found }, 86400);
  } catch (e) {
    return fail(String(e));
  }
}
