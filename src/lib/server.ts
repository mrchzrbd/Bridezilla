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
  });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json() as Promise<T>;
}

export function num(v: string | null, min: number, max: number) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}
