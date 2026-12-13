"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DESTINATIONS } from "@/data/destinations";
import type { Level } from "@/data/types";
import { bestLevelFor, estimateTotal, eur } from "@/lib/logic";
import { useStore } from "@/lib/store";
import { PopNumber, Segmented, SourceNote, Title } from "@/components/ui";

const LEVEL_NAME: Record<Level, string> = { budget: "Savvy", mid: "Comfy", luxury: "Treat ourselves" };

const BUILDER = [
  { k: "Flights", pct: 22 },
  { k: "Stays", pct: 38 },
  { k: "Food and drink", pct: 17 },
  { k: "Activities", pct: 10 },
  { k: "Getting around", pct: 5 },
  { k: "Shopping and souvenirs", pct: 3 },
  { k: "Insurance", pct: 2 },
  { k: "Buffer for surprises", pct: 3 },
];

export default function BudgetPage() {
  const { state, set, toast, tripFor } = useStore();
  const trip = tripFor("budget");
  const [total, setTotal] = useState(6000);
  const [nights, setNights] = useState(10);
  const [scope, setScope] = useState<"any" | "europe" | "world">("any");
  const [split, setSplit] = useState(BUILDER.map((b) => b.pct));

  useEffect(() => {
    if (!trip.on) return;
    if (trip.budget) setTotal(trip.budget);
    if (trip.nights) setNights(trip.nights);
  }, [trip.on, trip.budget, trip.nights]);

  const rows = useMemo(
    () =>
      DESTINATIONS.filter((d) => scope === "any" || (scope === "europe" ? d.europe : !d.europe))
        .map((d) => ({ d, level: bestLevelFor(d, nights, total), min: estimateTotal(d, nights, "budget") }))
        .sort((a, b) => a.min - b.min),
    [nights, total, scope],
  );
  const fits = rows.filter((r) => r.level);
  const sum = split.reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      <Title kicker="Budget planner and simulator" sub="Slide the total and the length. Every place shows the most comfortable way you can do it. Estimates for two, flights from Paris included.">
        What can we afford?
      </Title>

      <section className="card grid gap-6 p-6 md:grid-cols-[1fr_auto]">
        <div className="space-y-5">
          <label className="block">
            <span className="label">Total budget for two</span>
            <input type="range" min={1500} max={30000} step={250} value={total} onChange={(e) => setTotal(Number(e.target.value))} className="mt-2 w-full" />
          </label>
          <label className="block">
            <span className="label">Nights: <span className="tabular">{nights}</span></span>
            <input type="range" min={3} max={28} value={nights} onChange={(e) => setNights(Number(e.target.value))} className="mt-2 w-full" />
          </label>
          <Segmented label="Region" value={scope} onChange={setScope} options={[{ value: "any", label: "Everywhere" }, { value: "europe", label: "Europe" }, { value: "world", label: "Further" }]} />
        </div>
        <div className="flex flex-col items-start justify-center gap-2 md:items-end">
          <p className="text-5xl font-medium"><PopNumber value={total} format={eur} /></p>
          <p className="text-muted"><span className="tabular">{eur(Math.round(total / nights))}</span> per night for everything</p>
          <p className="text-muted"><span className="tabular">{fits.length}</span> of {rows.length} places fit</p>
          <button className="btn btn-primary mt-2" onClick={() => { set((s) => ({ ...s, trip: { ...s.trip, budget: total, nights } })); toast("Budget saved. The whole hub now knows."); }}>
            Use as our budget
          </button>
          {state.trip.budget && <span className="text-xs text-muted">Saved budget: {eur(state.trip.budget)}</span>}
        </div>
      </section>

      <section className="card divide-y divide-sage-100">
        {rows.map(({ d, level, min }) => {
          const at = level ? estimateTotal(d, nights, level) : min;
          const pct = Math.min(100, (at / total) * 100);
          return (
            <Link key={d.id} href={`/destinations/${d.id}`} className="grid items-center gap-2 p-4 hover:bg-sage-50 md:grid-cols-[220px_1fr_200px]">
              <span className="font-medium">{d.name}<span className="block text-sm font-normal text-muted">{d.country}</span></span>
              <span className="h-3 rounded-full bg-sage-100">
                <span className={`block h-3 rounded-full transition-all duration-500 ${level ? "bg-sage-500" : "bg-terra-300"}`} style={{ width: `${pct}%` }} />
              </span>
              <span className="text-sm md:text-right">
                {level ? (
                  <><span className="badge bg-sage-100 text-sage-800">{LEVEL_NAME[level]}</span> <span className="tabular">{eur(at)}</span></>
                ) : (
                  <span className="text-terra-700">Needs <span className="tabular">{eur(min - total)}</span> more</span>
                )}
              </span>
            </Link>
          );
        })}
      </section>

      <section className="card p-6">
        <h2 className="script text-4xl text-terra-500">Split the pot</h2>
        <p className="mb-4 text-muted">A typical honeymoon split. Drag to make it yours.</p>
        <div className="space-y-3">
          {BUILDER.map((b, i) => (
            <div key={b.k} className="grid items-center gap-3 sm:grid-cols-[200px_1fr_120px]">
              <span>{b.k}</span>
              <input type="range" min={0} max={60} value={split[i]} onChange={(e) => setSplit((s) => s.map((v, j) => (j === i ? Number(e.target.value) : v)))} aria-label={b.k} />
              <span className="tabular text-right">{eur(Math.round((total * split[i]) / Math.max(sum, 1)))}</span>
            </div>
          ))}
        </div>
        <SourceNote>Amounts are shares of {eur(total)}. Destination estimates use typical daily spend for two at each comfort level plus an economy return from Paris.</SourceNote>
      </section>
    </div>
  );
}
