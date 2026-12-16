"use client";

import { useEffect, useState } from "react";

/*
 * Shared data loader for every /api call in the app.
 * - Memory cache + a persistent copy in localStorage, so a page opened again
 *   (or the same place on another tab) shows its data at once.
 * - Stale-while-revalidate: old data is shown immediately and refreshed in
 *   the background once it is older than its "fresh" window.
 * - One automatic retry and a timeout, so a slow free API never leaves a
 *   section spinning forever.
 */

type Entry = { t: number; v: unknown };

const mem = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();
const KEY = "hq-fetch:";
const MAX_BYTES = 350_000; // one entry; bigger answers stay in memory only

/** How long an answer counts as fresh, and how long it may be shown at all. */
function windows(url: string): { fresh: number; keep: number } {
  const H = 3_600_000;
  if (url.includes("/api/forecast")) return { fresh: H / 2, keep: 12 * H };
  if (url.includes("/api/hotels/rates") || url.includes("/api/hotels/calendar")) return { fresh: H, keep: 12 * H };
  if (url.includes("/api/flights")) return { fresh: 3 * H, keep: 48 * H };
  if (url.includes("/api/stops/search")) return { fresh: 24 * H, keep: 7 * 24 * H };
  return { fresh: 12 * H, keep: 7 * 24 * H };
}

function readStore(url: string): Entry | undefined {
  const m = mem.get(url);
  if (m) return m;
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(KEY + url);
    if (!raw) return undefined;
    const e = JSON.parse(raw) as Entry;
    if (Date.now() - e.t > windows(url).keep) {
      window.localStorage.removeItem(KEY + url);
      return undefined;
    }
    mem.set(url, e);
    return e;
  } catch {
    return undefined;
  }
}

function prune(all = false) {
  try {
    const ls = window.localStorage;
    const rows: { k: string; t: number }[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (!k || !k.startsWith(KEY)) continue;
      try {
        rows.push({ k, t: (JSON.parse(ls.getItem(k) || "{}") as Entry).t || 0 });
      } catch {
        rows.push({ k, t: 0 });
      }
    }
    rows.sort((a, b) => a.t - b.t);
    const drop = all ? rows.length : Math.ceil(rows.length / 3);
    rows.slice(0, drop).forEach((r) => ls.removeItem(r.k));
  } catch {
    /* ignore */
  }
}

function writeStore(url: string, v: unknown) {
  const e = { t: Date.now(), v };
  mem.set(url, e);
  if (typeof window === "undefined") return;
  let raw: string;
  try {
    raw = JSON.stringify(e);
  } catch {
    return;
  }
  if (raw.length > MAX_BYTES) return;
  try {
    window.localStorage.setItem(KEY + url, raw);
  } catch {
    prune();
    try {
      window.localStorage.setItem(KEY + url, raw);
    } catch {
      /* storage full: memory only */
    }
  }
}

async function get(url: string, timeout: number) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok) throw new Error((await r.text()).slice(0, 200) || r.statusText);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

function load(url: string) {
  let p = inflight.get(url);
  if (!p) {
    p = get(url, 25_000)
      .catch(async (e) => {
        // one retry after a short pause: free APIs often fail once then answer
        await new Promise((r) => setTimeout(r, 900));
        try {
          return await get(url, 30_000);
        } catch {
          throw e;
        }
      })
      .then((j) => {
        writeStore(url, j);
        return j;
      });
    p.finally(() => inflight.delete(url)).catch(() => {});
    inflight.set(url, p);
  }
  return p;
}

/** Warm the cache for a URL (used before a page is opened). Never throws. */
export function prefetch(url: string | null | undefined) {
  if (!url || typeof window === "undefined") return;
  const e = readStore(url);
  if (e && Date.now() - e.t < windows(url).fresh) return;
  load(url).catch(() => {});
}

/** Cached value for a URL, if any (no network). */
export function peek<T>(url: string | null): T | null {
  if (!url) return null;
  return ((readStore(url)?.v as T) ?? null);
}

export function useFetch<T>(url: string | null) {
  // Read only the memory cache for the first render so server and client HTML match;
  // the persistent copy is applied in the effect right after mount.
  const [data, setData] = useState<T | null>(url ? ((mem.get(url)?.v as T) ?? null) : null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url && !mem.has(url));

  useEffect(() => {
    if (!url) {
      setData(null);
      setLoading(false);
      return;
    }
    let alive = true;
    const hit = readStore(url);
    setError(null);
    if (hit) {
      setData(hit.v as T);
      setLoading(false);
      if (Date.now() - hit.t < windows(url).fresh) return;
      // stale: refresh quietly, keep showing the old answer
      load(url)
        .then((j) => alive && setData(j as T))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }
    setData(null);
    setLoading(true);
    load(url)
      .then((j) => {
        if (alive) setData(j as T);
      })
      .catch((e) => alive && setError(String(e?.name === "AbortError" ? "timeout" : e?.message ?? e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [url]);

  return { data, error, loading };
}
