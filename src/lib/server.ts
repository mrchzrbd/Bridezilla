import { NextResponse } from "next/server";

export const UA = "HoneymoonHub/0.1 (personal gift project; https://vercel.com)";

/** JSON response cached on Vercel's CDN */
export function cached(data: unknown, seconds: number) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 4}` },
  });
}

export function fail(msg: string, status = 502) {
  return NextResponse.json({ error: msg }, { status });
}

export async function getJson<T>(url: string, revalidate: number, init?: RequestInit): Promise<T> {
  const r = await fetch(url, {
    ...init,
    headers: { "User-Agent": UA, Accept: "application/json", ...(init?.headers ?? {}) },
    next: { revalidate },
    // a hanging free API must not hold the whole route until Vercel kills it
    signal: init?.signal ?? AbortSignal.timeout(12_000),
  });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json() as Promise<T>;
}

export function num(v: string | null, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

/**
 * Where a route should work: a catalogue id (?dest=bali) or a built trip's explicit
 * pages, position and airport (?pages=Beijing|Shanghai&lat=&lon=&iata=PEK&hours=11&pts=lat,lon|lat,lon).
 */
export async function placeFromQuery(sp: URLSearchParams) {
  const id = sp.get("dest");
  if (id) {
    const { BY_ID } = await import("@/data/destinations");
    const { DEST_AIRPORT } = await import("@/data/airports");
    const d = BY_ID[id];
    if (!d) return null;
    return { id, pages: d.guidePages, lat: d.lat, lon: d.lon, home: (d.photoAt ?? [d.lat, d.lon]) as [number, number], iata: DEST_AIRPORT[id] ?? null, hours: d.flightHours, pts: null as [number, number][] | null };
  }
  const pages = (sp.get("pages") ?? "").split("|").map((x) => x.trim()).filter(Boolean).slice(0, 5);
  const lat = num(sp.get("lat"), -90, 90), lon = num(sp.get("lon"), -180, 180);
  if (!pages.length || lat == null || lon == null) return null;
  const iata = /^[A-Z]{3}$/.test(sp.get("iata") ?? "") ? sp.get("iata") : null;
  const pts = (sp.get("pts") ?? "").split("|").map((x) => x.split(",").map(Number)).filter((x) => x.length === 2 && x.every(Number.isFinite)) as [number, number][];
  return { id: null, pages, lat, lon, home: [lat, lon] as [number, number], iata, hours: num(sp.get("hours"), 0, 60) ?? 12, pts: pts.length ? pts : null };
}
