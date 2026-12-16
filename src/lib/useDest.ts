"use client";

import { useMemo } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { DEST_AIRPORT } from "@/data/airports";
import { priceLevel } from "./live";
import { useStore } from "./store";
import { tripToDest, type TripPlan } from "./trips";

const withAirport = (d: Destination): Destination => (d.airport || !DEST_AIRPORT[d.id] ? d : { ...d, airport: DEST_AIRPORT[d.id] });

/** One place to look up any destination: a catalogue idea or a trip the couple built. */
export function useDests() {
  const { s } = useStore();
  const trips = s.trips;
  return useMemo(() => {
    const built = Object.values(trips ?? {})
      .map((t: TripPlan) => tripToDest(t, priceLevel))
      .filter((d): d is Destination => !!d)
      .sort((a, b) => (trips![b.id].at > trips![a.id].at ? 1 : -1));
    const byId: Record<string, Destination> = { ...BY_ID };
    for (const d of built) byId[d.id] = d;
    const get = (id: string | null | undefined): Destination | undefined => (id && byId[id] ? withAirport(byId[id]) : undefined);
    return { get, built, all: [...built, ...ALL] as Destination[], catalogue: ALL };
  }, [trips]);
}

export function useDest(id: string | null | undefined) {
  return useDests().get(id);
}

/** Query string a server route needs to work on any destination. */
export function destQuery(d: Destination) {
  if (!d.trip) return `dest=${encodeURIComponent(d.id)}`;
  const p = new URLSearchParams();
  p.set("pages", d.guidePages.join("|"));
  p.set("lat", String(d.lat));
  p.set("lon", String(d.lon));
  if (d.airport ?? d.trip.airport) p.set("iata", (d.airport ?? d.trip.airport)!);
  p.set("hours", String(d.flightHours));
  p.set("pts", d.trip.stops.map((s) => `${s.snap.lat.toFixed(4)},${s.snap.lon.toFixed(4)}`).join("|"));
  return p.toString();
}
