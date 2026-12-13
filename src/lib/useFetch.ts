"use client";

import { useEffect, useState } from "react";

const cache = new Map<string, unknown>();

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
    fetch(url)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.text()) || r.statusText);
        return r.json();
      })
      .then((j) => {
        cache.set(url, j);
        if (alive) setData(j);
      })
      .catch((e) => alive && setError(String(e.message ?? e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [url]);

  return { data, error, loading };
}
