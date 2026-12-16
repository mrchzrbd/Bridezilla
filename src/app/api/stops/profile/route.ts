import { cached, fail } from "@/lib/server";
import { stopProfile } from "@/lib/stops";

export const maxDuration = 30;

/** Everything about one place: position, country, currency, photo, airports, 2-year climate. ?title=Beijing */
export async function GET(req: Request) {
  const title = (new URL(req.url).searchParams.get("title") ?? "").trim().slice(0, 120);
  if (!title) return fail("title is required", 400);
  try {
    const p = await stopProfile(title);
    if (!p) return fail("no such place", 404);
    return cached({ source: "Wikivoyage, Wikidata, Open-Meteo", profile: p }, 86400 * 7);
  } catch (e) {
    return fail(String(e));
  }
}
