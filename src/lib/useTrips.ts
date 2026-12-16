"use client";

import { useCallback } from "react";
import { useStore } from "./store";
import { uid } from "./model";
import { snapOf, type TripPlan, type TripStop } from "./trips";
import type { StopProfile } from "./stops";

const profiles = new Map<string, Promise<StopProfile | null>>();

/** Live profile of a place (cached per page view). */
export function fetchProfile(title: string) {
  if (!profiles.has(title)) {
    profiles.set(
      title,
      fetch(`/api/stops/profile?title=${encodeURIComponent(title)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { profile?: StopProfile } | null) => j?.profile ?? null)
        .catch(() => null),
    );
  }
  return profiles.get(title)!;
}

/** Default nights for a stop, from its kind. */
export const nightsFor = (kind: string | null, count: number) =>
  Math.max(2, Math.min(7, kind === "island" || kind === "beach" ? 5 : kind === "big city" ? 4 : kind === "park" ? 3 : count > 2 ? 3 : 4));

/** Create, edit and delete the couple's own trips. Changes sync to both phones. */
export function useTrips() {
  const { s, me, update } = useStore();
  const trips = s.trips ?? {};

  const put = useCallback(
    (t: TripPlan, note?: { en: string; fr: string }) =>
      update((p) => ({ ...p, trips: { ...(p.trips ?? {}), [t.id]: { ...t, at: new Date().toISOString() } } }), note),
    [update],
  );

  const create = useCallback(
    (stops: TripStop[] = [], from?: string, name?: string): TripPlan => {
      const t: TripPlan = { id: `t-${uid()}`, stops, from, name, by: me?.id ?? "", at: new Date().toISOString() };
      put(t, stops.length ? { en: `started a trip: ${stops.map((x) => x.snap.name.en).join(", ")}`, fr: `a lancé un voyage : ${stops.map((x) => x.snap.name.fr).join(", ")}` } : undefined);
      return t;
    },
    [me, put],
  );

  const addStop = useCallback(
    async (tripId: string | null, title: string, at?: number): Promise<{ trip: TripPlan | null; ok: boolean }> => {
      const prof = await fetchProfile(title);
      const cur = tripId ? trips[tripId] : null;
      if (!prof) return { trip: cur, ok: false };
      const stop: TripStop = { title: prof.title, nights: nightsFor(prof.kind, (cur?.stops.length ?? 0) + 1), snap: snapOf(prof) };
      if (!cur) return { trip: create([stop]), ok: true };
      if (cur.stops.some((x) => x.title === prof.title)) return { trip: cur, ok: true };
      const stops = [...cur.stops];
      stops.splice(at ?? stops.length, 0, stop);
      const t = { ...cur, stops };
      put(t, { en: `added ${prof.name.en} to a trip`, fr: `a ajouté ${prof.name.fr} à un voyage` });
      return { trip: t, ok: true };
    },
    [trips, create, put],
  );

  const edit = useCallback(
    (tripId: string, f: (t: TripPlan) => TripPlan) => {
      const cur = trips[tripId];
      if (cur) put(f(cur));
    },
    [trips, put],
  );

  const remove = useCallback(
    (tripId: string) =>
      update((p) => {
        const t = { ...(p.trips ?? {}) };
        delete t[tripId];
        return { ...p, trips: t, shortlist: p.shortlist.filter((x) => x !== tripId) };
      }),
    [update],
  );

  /** Turn a catalogue idea into an editable trip: its guide pages become the stops. */
  const fromIdea = useCallback(
    async (idea: { id: string; guidePages: string[]; name: string; idealNights: [number, number] }) => {
      const found = (await Promise.all(idea.guidePages.slice(0, 5).map(fetchProfile))).filter((p): p is StopProfile => !!p);
      if (!found.length) return null;
      const total = Math.round((idea.idealNights[0] + idea.idealNights[1]) / 2);
      const each = Math.max(2, Math.round(total / found.length));
      return create(found.map((p) => ({ title: p.title, nights: each, snap: snapOf(p) })), idea.id);
    },
    [create],
  );

  return { trips, list: Object.values(trips).sort((a, b) => (b.at > a.at ? 1 : -1)), create, addStop, edit, remove, fromIdea, put };
}
