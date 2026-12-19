import { cached, country, fail, itunesLookup } from "@/lib/server";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const ids = (sp.get("ids") ?? "").split(",").filter((x) => /^\d+$/.test(x)).slice(0, 150);
  if (!ids.length) return fail("ids is required", 400);
  try {
    return cached({ tracks: await itunesLookup(ids, country(sp.get("cc"))) }, 3600 * 24);
  } catch (e) {
    return fail(String(e));
  }
}
