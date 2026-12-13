"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DESTINATIONS } from "@/data/destinations";
import { monthRating, MONTHS, MONTHS_LONG, type MonthRating } from "@/lib/logic";
import { tripMonth, useStore } from "@/lib/store";
import { Segmented, Title } from "@/components/ui";
import { DestinationCard } from "@/components/DestinationCard";
import { ClimateChart } from "../destinations/[id]/Guide";

const CELL: Record<MonthRating, string> = {
  great: "bg-sage-500",
  fine: "bg-sage-200",
  avoid: "bg-terra-100",
};

export default function Seasons() {
  const { tripFor } = useStore();
  const trip = tripFor("seasons");
  const [month, setMonth] = useState(7);
  const [scope, setScope] = useState<"any" | "europe" | "world">("any");
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    const m = trip.on ? tripMonth(trip) : null;
    if (m) setMonth(m);
  }, [trip.on, trip.startDate]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const order: Record<MonthRating, number> = { great: 0, fine: 1, avoid: 2 };
    return DESTINATIONS.filter((d) => scope === "any" || (scope === "europe" ? d.europe : !d.europe)).sort(
      (a, b) => order[monthRating(a, month)] - order[monthRating(b, month)] || a.flightHours - b.flightHours,
    );
  }, [month, scope]);
  const ideal = list.filter((d) => monthRating(d, month) === "great");
  const sel = DESTINATIONS.find((d) => d.id === picked);

  return (
    <div className="space-y-8">
      <Title kicker="Seasons and timing" sub="Pick the month you leave. Green is ideal (weather, sea, crowds and prices balanced), pale is fine, peach is better avoided. Tap a place to see its real climate.">
        Where is ideal when?
      </Title>

      <div className="flex flex-wrap items-center gap-3">
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
          {MONTHS.map((m, i) => (
            <button key={m} className="chip justify-center" aria-pressed={month === i + 1} onClick={() => setMonth(i + 1)}>{m}</button>
          ))}
        </div>
        <Segmented label="Region" value={scope} onChange={setScope} options={[{ value: "any", label: "Everywhere" }, { value: "europe", label: "Europe" }, { value: "world", label: "Further" }]} />
      </div>

      <section>
        <h2 className="script mb-3 text-4xl text-terra-500">{ideal.length} ideal places in {MONTHS_LONG[month - 1]}</h2>
        {month === 7 && <p className="mb-4 text-muted">July 2027 is the wedding month. Right after the big day, Europe is at peak heat, crowds and prices, so it pays to book early or look further away.</p>}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ideal.slice(0, 6).map((d) => <DestinationCard key={d.id} d={d} month={month} compact />)}
        </div>
        {ideal.length > 6 && <Link href={`/explore?lens=${month === 7 ? "after-wedding" : month === 9 ? "september" : ""}`} className="mt-3 inline-block text-sm text-sage-700 underline">See them all in Explore</Link>}
      </section>

      <section className="card p-5">
        <p className="label mb-3">The whole year at a glance</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th className="text-left font-normal text-muted">Place</th>
                {MONTHS.map((m, i) => (
                  <th key={m} className={`w-10 font-normal ${month === i + 1 ? "text-terra-600" : "text-muted"}`}>{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id} className={`cursor-pointer ${picked === d.id ? "bg-terra-50" : "hover:bg-sage-50"}`} onClick={() => setPicked(d.id)}>
                  <td className="whitespace-nowrap pr-2"><button className="text-left hover:underline">{d.name}</button></td>
                  {MONTHS.map((m, i) => {
                    const r = monthRating(d, i + 1);
                    return (
                      <td key={m} title={`${d.name}, ${MONTHS_LONG[i]}: ${r}`}>
                        <span className={`block h-6 rounded-md ${CELL[r]} ${month === i + 1 ? "ring-2 ring-terra-400" : ""}`} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-1"><span className="h-3 w-5 rounded bg-sage-500" /> Ideal</span>
          <span className="flex items-center gap-1"><span className="h-3 w-5 rounded bg-sage-200" /> Fine</span>
          <span className="flex items-center gap-1"><span className="h-3 w-5 rounded bg-terra-100" /> Avoid</span>
        </div>
      </section>

      {sel && (
        <section className="animate-rise space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="script text-4xl text-terra-500">{sel.name}, month by month</h2>
            <Link className="btn btn-ghost" href={`/destinations/${sel.id}`}>Full guide</Link>
          </div>
          <ClimateChart d={sel} highlight={month} />
        </section>
      )}
    </div>
  );
}
