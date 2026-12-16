import { cached, fail } from "@/lib/server";
import { searchStops } from "@/lib/stops";

export const maxDuration = 20;

/** Any place with a Wikivoyage guide. ?q=beijing */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return cached({ hits: [] }, 60);
  try {
    const r = await searchStops(q);
    // when Wikidata was slow, answer anyway but let the next search try again soon
    return cached({ source: "Wikivoyage, Wikidata", hits: r.hits }, r.partial ? 60 : 86400 * 3);
  } catch (e) {
    return fail(String(e));
  }
}
