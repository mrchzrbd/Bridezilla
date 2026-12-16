import { cached, fail, num } from "@/lib/server";
import { nearbyStops } from "@/lib/stops";

export const maxDuration = 25;

/** Well-known guide places near a point: ideas for the next stop. ?lat=&lon=&r=400 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const lat = num(sp.get("lat"), -90, 90), lon = num(sp.get("lon"), -180, 180);
  const r = num(sp.get("r"), 20, 1500) ?? 400;
  if (lat == null || lon == null) return fail("lat and lon are required", 400);
  try {
    return cached({ source: "Wikidata, Wikivoyage", hits: await nearbyStops(lat, lon, r) }, 86400 * 7);
  } catch (e) {
    return fail(String(e));
  }
}
