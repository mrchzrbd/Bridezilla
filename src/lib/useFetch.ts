"use client";

import { useEffect, useState } from "react";

const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

function load(url: string) {
  let p = inflight.get(url);
  if (!p) {
    p = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error((await r.text()) || r.statusText);
      const j = await r.json();
      cache.set(url, j);
      return j;
    });
    p.finally(() => inflight.delete(url)).catch(() => {});
    inflight.set(url, p);
  }
  return p;
}

export function useFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(url ? ((cache.get(url) as T) ?? null) : null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url && !cache.has(url));

  useEffect(() => {
    if (!url) return;
    if (cache.has(url)) {
      setData(cache.get(url) as T);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    load(url)
      .then((j) => {
        if (alive) setData(j as T);
      })
      .catch((e) => alive && setError(String(e.message ?? e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [url]);

  return { data, error, loading };
}
