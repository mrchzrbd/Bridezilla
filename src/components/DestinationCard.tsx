"use client";

import Link from "next/link";
import type { Destination, Level } from "@/data/types";
import { estimateTotal, eur, hoursLabel, monthRating, MONTHS_LONG } from "@/lib/logic";
import { Heart, Photo, Tilt, WhoLoves } from "./ui";

export function DestinationCard({
  d, nights = 10, level = "mid", month = null, score, compact = false,
}: { d: Destination; nights?: number; level?: Level; month?: number | null; score?: number; compact?: boolean }) {
  const total = estimateTotal(d, nights, level);
  const rating = month ? monthRating(d, month) : null;
  const key = `dest:${d.id}`;
  return (
    <Tilt>
      <Link href={`/destinations/${d.id}`} className="card group block overflow-hidden">
        <div className="relative">
          <Photo title={d.wiki} alt={d.name} className={compact ? "h-36" : "h-48"} />
          <div className="fade-bottom absolute inset-x-0 bottom-0 h-24 opacity-70" />
          <div className="absolute right-3 top-3"><Heart id={key} item={{ label: d.name, kind: "destination", href: `/destinations/${d.id}` }} /></div>
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {rating === "great" && <span className="badge bg-sage-600 text-white">Ideal in {MONTHS_LONG[month! - 1]}</span>}
            {rating === "avoid" && <span className="badge bg-terra-100 text-terra-700">Not ideal in {MONTHS_LONG[month! - 1]}</span>}
            {score != null && <span className="badge bg-white/90 text-sage-800">{score}% match</span>}
          </div>
          <div className="absolute bottom-3 left-3 right-3 text-white">
            <p className="label !text-white/85">{d.country}</p>
            <h3 className="text-xl font-medium leading-tight">{d.name}</h3>
          </div>
        </div>
        <div className="space-y-2 p-4">
          {!compact && <p className="text-sm text-muted">{d.tagline}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="tabular" title="Estimate for two, flights included">{eur(total)} <span className="text-muted">for {nights} nights</span></span>
            <span className="text-muted">{hoursLabel(d.flightHours)} {d.direct ? "direct" : "with a stop"}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-sage-700 group-hover:underline">Open the guide</span>
            <WhoLoves id={key} />
          </div>
        </div>
      </Link>
    </Tilt>
  );
}
