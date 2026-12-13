import { cached, fail, getJson } from "@/lib/server";

interface R { date: string; rates: Record<string, number> }

/** Euro exchange rates (European Central Bank via Frankfurter) plus open.er-api for currencies the ECB does not publish. */
export async function GET() {
  try {
    const ecb = await getJson<R>("https://api.frankfurter.dev/v1/latest?base=EUR", 3600 * 6);
    let extra: Record<string, number> = {};
    try {
      const o = await getJson<{ rates: Record<string, number> }>("https://open.er-api.com/v6/latest/EUR", 3600 * 6);
      extra = o.rates;
    } catch {
      /* optional */
    }
    return cached({ date: ecb.date, source: "European Central Bank (Frankfurter) and open.er-api.com", rates: { ...extra, ...ecb.rates, EUR: 1 } }, 3600 * 6);
  } catch (e) {
    return fail(String(e));
  }
}
