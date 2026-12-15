import { ratesOf, validDate, validKey, type Rate } from "@/lib/hotels";
import { cached, fail } from "@/lib/server";

export const maxDuration = 30;

/** Live nightly prices for up to 30 hotels at once, for the couple's dates (EUR, per room per night). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const keys = (sp.get("keys") ?? "").split(",").filter(validKey).slice(0, 30);
  const chkIn = sp.get("in");
  const chkOut = sp.get("out");
  if (!keys.length || !validDate(chkIn) || !validDate(chkOut)) return fail("keys, in and out are required", 400);
  const out: Record<string, Rate[]> = {};
  let i = 0;
  const worker = async () => {
    while (i < keys.length) {
      const k = keys[i++];
      try {
        out[k] = await ratesOf(k, chkIn!, chkOut!);
      } catch {
        out[k] = [];
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return cached({ source: "Xotelo (Booking.com, Trip.com, Agoda, Vio…)", in: chkIn, out: chkOut, currency: "EUR", at: new Date().toISOString(), rates: out }, 3600 * 3);
}
