import { cached, fail } from "@/lib/server";

const CSV = "https://raw.githubusercontent.com/ilyankou/passport-index-dataset/master/passport-index-tidy-iso2.csv";

/**
 * Visa requirements from the open Passport Index dataset.
 * ?passports=FR,DZ&dest=IT,JP  -> { FR: { IT: "visa free", JP: "90" }, ... }
 * Values: a number = days visa free, "visa free", "visa on arrival", "e-visa", "eta", "visa required", "-1" = own country.
 */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const passports = (sp.get("passports") ?? "").toUpperCase().split(",").filter((c) => /^[A-Z]{2}$/.test(c)).slice(0, 6);
  const dest = (sp.get("dest") ?? "").toUpperCase().split(",").filter((c) => /^[A-Z]{2}$/.test(c));
  if (!passports.length) return fail("passports is required", 400);
  try {
    const r = await fetch(CSV, { next: { revalidate: 86400 } });
    if (!r.ok) throw new Error(`dataset answered ${r.status}`);
    const text = await r.text();
    const out: Record<string, Record<string, string>> = {};
    passports.forEach((p) => (out[p] = {}));
    for (const line of text.split("\n")) {
      const [p, d, req] = line.trim().split(",");
      if (!out[p] || (dest.length && !dest.includes(d))) continue;
      out[p][d] = req;
    }
    return cached({ source: "Passport Index dataset (github.com/ilyankou/passport-index-dataset)", requirements: out }, 86400);
  } catch (e) {
    return fail(String(e));
  }
}
