import { heatmapOf, validDate, validKey } from "@/lib/hotels";
import { cached, fail } from "@/lib/server";

/** Which check-in days are cheap, average or expensive for one hotel. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const key = sp.get("key");
  const chkOut = sp.get("out");
  if (!validKey(key) || !validDate(chkOut)) return fail("key and out are required", 400);
  try {
    const h = await heatmapOf(key!, chkOut!);
    if (!h) return fail("no calendar");
    return cached({ source: "Xotelo", ...h }, 86400);
  } catch (e) {
    return fail(String(e));
  }
}
