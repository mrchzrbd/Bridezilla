"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { REGIONS, VIBES, VIBE_LABELS, type Region, type Vibe } from "@/data/types";
import { ALL_ACTIVITIES, ALL_STAY_TYPES, DEFAULT_FILTERS, eur, MONTHS, search, type Filters } from "@/lib/logic";
import { tripMonth, useStore } from "@/lib/store";
import { DestinationCard } from "@/components/DestinationCard";
import { Empty, Segmented, Sheet, Title } from "@/components/ui";
import { VibeIcon } from "@/components/Botanical";

const LENSES: { id: string; label: string; apply: Partial<Filters> }[] = [
  { id: "after-wedding", label: "Ideal right after the wedding", apply: { month: 7, sort: "match" } },
  { id: "september", label: "September escape", apply: { month: 9, sort: "match" } },
  { id: "europe", label: "Stay in Europe", apply: { scope: "europe" } },
  { id: "far", label: "Far, far away", apply: { scope: "world" } },
  { id: "short-flight", label: "Under 4h flight", apply: { maxFlight: 4 } },
  { id: "direct", label: "Direct flights only", apply: { directOnly: true } },
  { id: "under-6k", label: "Under €6,000", apply: { budget: 6000 } },
  { id: "overwater", label: "Overwater dreams", apply: { stayType: "Overwater" } },
  { id: "food", label: "Eat our way through it", apply: { vibes: ["food"] } },
  { id: "two-centre", label: "City then beach", apply: { vibes: ["city", "beach"] } },
  { id: "wild", label: "Wild & adventurous", apply: { vibes: ["adventure", "nature"] } },
];

function ExploreInner() {
  const sp = useSearchParams();
  const { tripFor } = useStore();
  const trip = tripFor("explore");
  const [f, setF] = useState<Filters>(DEFAULT_FILTERS);
  const [lens, setLens] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [shake, setShake] = useState(0);

  // trip context flows in as defaults, and the URL can preset a lens or vibe
  useEffect(() => {
    const vibe = sp.get("vibe") as Vibe | null;
    const l = LENSES.find((x) => x.id === sp.get("lens"));
    setF((cur) => ({
      ...cur,
      ...(trip.on && {
        budget: trip.budget ?? cur.budget,
        month: tripMonth(trip) ?? cur.month,
        nights: trip.nights ?? cur.nights,
        level: trip.level,
      }),
      ...(vibe && VIBES.includes(vibe) ? { vibes: [vibe] } : {}),
      ...(l?.apply ?? {}),
      ...(sp.get("q") ? { q: sp.get("q")! } : {}),
    }));
    if (l) setLens(l.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp, trip.on, trip.budget, trip.startDate, trip.nights, trip.level]);

  const results = useMemo(() => search(f), [f]);
  const up = (patch: Partial<Filters>) => setF((c) => ({ ...c, ...patch }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const activeCount =
    f.vibes.length + f.regions.length + (f.scope !== "any" ? 1 : 0) + (f.budget != null ? 1 : 0) + (f.month ? 1 : 0) +
    (f.maxFlight != null ? 1 : 0) + (f.directOnly ? 1 : 0) + (f.activity ? 1 : 0) + (f.stayType ? 1 : 0);

  const filters = (
    <div className="space-y-6">
      <div>
        <p className="label mb-2">Vibe</p>
        <div className="flex flex-wrap gap-2">
          {VIBES.map((v) => (
            <button key={v} className="chip" aria-pressed={f.vibes.includes(v)} onClick={() => up({ vibes: toggle(f.vibes, v) })}>
              <VibeIcon vibe={v} className="h-4 w-4" /> {VIBE_LABELS[v]}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="label mb-2">Where</p>
        <Segmented label="Europe or further" value={f.scope} onChange={(v) => up({ scope: v })}
          options={[{ value: "any", label: "Anywhere" }, { value: "europe", label: "Europe" }, { value: "world", label: "Further afield" }]} />
        <div className="mt-3 flex flex-wrap gap-2">
          {REGIONS.map((r) => (
            <button key={r} className="chip" aria-pressed={f.regions.includes(r)} onClick={() => up({ regions: toggle<Region>(f.regions, r) })}>{r}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="label mb-2">When</p>
        <div className="grid grid-cols-6 gap-1.5">
          {MONTHS.map((m, i) => (
            <button key={m} className="chip justify-center !px-0" aria-pressed={f.month === i + 1} onClick={() => up({ month: f.month === i + 1 ? null : i + 1 })}>{m}</button>
          ))}
        </div>
      </div>
      <div>
        <p className="label mb-2">How long: <span className="tabular normal-case tracking-normal text-ink">{f.nights} nights</span></p>
        <input type="range" min={3} max={28} value={f.nights} onChange={(e) => up({ nights: Number(e.target.value) })} className="w-full" aria-label="Nights" />
      </div>
      <div>
        <p className="label mb-2">Max budget for two, flights included: <span className="tabular normal-case tracking-normal text-ink">{f.budget ? eur(f.budget) : "no limit"}</span></p>
        <input type="range" min={1500} max={30000} step={500} value={f.budget ?? 30000}
          onChange={(e) => { const v = Number(e.target.value); up({ budget: v >= 30000 ? null : v }); }} className="w-full" aria-label="Budget" />
        <div className="mt-2">
          <Segmented label="Comfort level" value={f.level} onChange={(v) => up({ level: v })}
            options={[{ value: "budget", label: "Savvy" }, { value: "mid", label: "Comfy" }, { value: "luxury", label: "Treat ourselves" }]} />
        </div>
      </div>
      <div>
        <p className="label mb-2">Max flight time: <span className="tabular normal-case tracking-normal text-ink">{f.maxFlight ? `${f.maxFlight}h` : "any"}</span></p>
        <input type="range" min={1} max={24} value={f.maxFlight ?? 24} onChange={(e) => { const v = Number(e.target.value); up({ maxFlight: v >= 24 ? null : v }); }} className="w-full" aria-label="Max flight hours" />
        <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={f.directOnly} onChange={(e) => up({ directOnly: e.target.checked })} /> Direct flights from Paris only</label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Activity</span>
          <select className="field mt-1" value={f.activity} onChange={(e) => up({ activity: e.target.value })}>
            <option value="">Any</option>
            {ALL_ACTIVITIES.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">Stay type</span>
          <select className="field mt-1" value={f.stayType} onChange={(e) => up({ stayType: e.target.value })}>
            <option value="">Any</option>
            {ALL_STAY_TYPES.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
      </div>
      <button className="btn btn-ghost w-full" onClick={() => { setF({ ...DEFAULT_FILTERS }); setLens(null); }}>Clear everything</button>
    </div>
  );

  return (
    <div>
      <Title kicker="The whole world of honeymoons" sub="Mix any lenses: vibe, place, month, length, budget, flight time, activity or stay type. Everything opens into a full guide.">
        Explore
      </Title>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className={`relative flex-1 ${shake ? "animate-shake" : ""}`} key={shake}>
          <input
            className="field pr-10"
            placeholder="Search anything: snorkelling, ryokan, Lisbon, pasta..."
            value={f.q}
            onChange={(e) => up({ q: e.target.value })}
            aria-label="Search"
          />
          {f.q && (
            <button aria-label="Clear search" onClick={() => up({ q: "" })}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full px-2 text-muted transition hover:opacity-60">✕</button>
          )}
        </div>
        <div className="flex gap-2">
          <Segmented label="Sort" value={f.sort} onChange={(v) => up({ sort: v })}
            options={[{ value: "match", label: "Best match" }, { value: "cost", label: "Cheapest" }, { value: "flight", label: "Closest" }, { value: "name", label: "A to Z" }]} />
          <button className="btn btn-ghost lg:hidden" onClick={() => setOpen(true)}>Filters{activeCount ? ` (${activeCount})` : ""}</button>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {LENSES.map((l) => (
          <button key={l.id} className="chip" aria-pressed={lens === l.id}
            onClick={() => { if (lens === l.id) { setLens(null); setF({ ...DEFAULT_FILTERS }); } else { setLens(l.id); setF({ ...DEFAULT_FILTERS, ...l.apply }); } }}>
            {l.label}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        <aside className="card hidden h-fit p-5 lg:block">{filters}</aside>
        <section>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            <span className="tabular">{results.length}</span> place{results.length === 1 ? "" : "s"}{f.month ? `, rated for ${MONTHS[f.month - 1]}` : ""}
          </p>
          {results.length === 0 ? (
            <Empty title="Too picky, even for Bridezilla" body="Nothing matches all of that. Loosen a filter or two and the world comes back."
              action={<button className="btn btn-primary" onClick={() => { setShake((s) => s + 1); setF({ ...DEFAULT_FILTERS }); setLens(null); }}>Reset filters</button>} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {results.map(({ d, score }, i) => (
                <div key={d.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <DestinationCard d={d} nights={f.nights} level={f.level} month={f.month} score={score} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Filters">{filters}</Sheet>
    </div>
  );
}

export default function Explore() {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      <ExploreInner />
    </Suspense>
  );
}
