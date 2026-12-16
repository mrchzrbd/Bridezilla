import { cached, fail, placeFromQuery } from "@/lib/server";
import { airportInfo, airportRoutes, liveFares, optionsFrom } from "@/lib/flights";

export const maxDuration = 30;

/**
 * How to fly there from Paris.
 * ?dest=bali[&month=2027-07]
 * Routes: the arrival airport's Wikipedia table (who flies where, this season).
 * Fares: live from Aviasales when TRAVELPAYOUTS_TOKEN is set (free), else none.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const d = await placeFromQuery(sp);
  if (!d) return fail("unknown place", 400);
  const iata = d.iata;
  if (!iata) return fail("no airport for this place", 404);
  const month = /^\d{4}-\d{2}$/.test(sp.get("month") ?? "") ? sp.get("month")! : null;
  try {
    const airport = await airportInfo(iata);
    if (!airport) return fail("airport not found");
    const routes = await airportRoutes(airport.title).catch(() => []);
    const options = optionsFrom(airport, routes, d.hours);
    const token = process.env.TRAVELPAYOUTS_TOKEN;
    const fares = token && month ? await liveFares(iata, month, token).catch(() => []) : null;
    return cached(
      {
        source: "Wikipedia",
        page: `https://en.wikipedia.org/wiki/${encodeURIComponent(airport.title.replace(/ /g, "_"))}#Airlines_and_destinations`,
        airport,
        airlines: routes.length,
        destinations: new Set(routes.flatMap((r) => r.dests.map((x) => x.target))).size,
        options,
        fares,
        at: new Date().toISOString(),
      },
      86400,
    );
  } catch (e) {
    return fail(String(e));
  }
}
