import { appleIdFromUrl, cached, country, fail, itunesLookup, itunesSearch } from "@/lib/server";

/** Apple Music catalogue search. Also accepts a pasted Apple Music song link. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 200);
  const cc = country(sp.get("cc"));
  if (!q) return fail("q is required", 400);
  try {
    const id = appleIdFromUrl(q);
    const tracks = id ? await itunesLookup([id], cc) : await itunesSearch(q, cc, 30);
    return cached({ tracks }, 3600 * 6);
  } catch (e) {
    return fail(String(e));
  }
}
