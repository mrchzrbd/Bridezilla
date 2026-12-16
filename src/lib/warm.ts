"use client";

import type { Destination } from "@/data/types";
import { destQuery } from "@/lib/useDest";
import { prefetch } from "@/lib/useFetch";
import { tripToDest } from "@/lib/trips";
import { priceLevel } from "@/lib/live";

/** The slow answers a destination page needs, started early so the page opens filled. */
export function warmDest(d: Destination | null | undefined) {
  if (!d || typeof window === "undefined") return;
  const q = destQuery(d);
  const run = () => {
    prefetch(`/api/hotels?${q}`);
    prefetch(`/api/todo?${q}`);
    prefetch(`/api/guide?pages=${encodeURIComponent(d.guidePages.join(","))}`);
    prefetch(`/api/forecast?lat=${d.lat}&lon=${d.lon}`);
  };
  const w = window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 1500 });
  else setTimeout(run, 300);
}

/** One destination per stop of a multi-city trip (keeps the trip's id so likes stay on the trip). */
export function stopViews(d: Destination): Destination[] {
  const t = d.trip;
  if (!t || t.stops.length < 2) return [d];
  return t.stops.map((st) => {
    const one = tripToDest({ id: d.id, stops: [st], by: "", at: "" }, priceLevel);
    return one ? { ...one, id: d.id } : d;
  });
}

/** Warm a whole trip: trip-wide answers plus each city's own. */
export function warmTrip(d: Destination | null | undefined) {
  if (!d) return;
  warmDest(d);
  const v = stopViews(d);
  if (v.length > 1) v.forEach(warmDest);
}
