import { BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { priceLevel } from "./live";
import { tripToDest, type TripPlan } from "./trips";

let last: Record<string, TripPlan> | undefined;

/**
 * Make the couple's own trips look like any other destination to the rest of the app
 * (shortlist, plan, board, home...), by adding them to the lookup table on this device.
 * Browser only: the server never holds a couple's trips.
 */
export function registerTrips(trips: Record<string, TripPlan> | undefined) {
  if (typeof window === "undefined" || trips === last) return;
  last = trips;
  const table = BY_ID as Record<string, Destination>;
  for (const id of Object.keys(table)) if (id.startsWith("t-") && !trips?.[id]) delete table[id];
  for (const t of Object.values(trips ?? {})) {
    const d = tripToDest(t, priceLevel);
    if (d) table[d.id] = d;
    else delete table[t.id];
  }
}
