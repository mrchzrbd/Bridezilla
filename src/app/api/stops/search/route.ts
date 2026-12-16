import { cached, fail } from "@/lib/server";
import { searchStops } from "@/lib/stops";

export const maxDuration = 20;

/** Any place with a Wikivoyage guide. ?q=beijing */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return cached({ hits: [] }, 60);
  try {
    return cached({ source: "Wikivoyage, Wikidata", hits: await searchStops(q) }, 86400 * 3);
  } catch (e) {
    return fail(String(e));
  }
}
