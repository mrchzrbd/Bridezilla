"use client";

import Link from "next/link";
import { useState } from "react";
import { byId } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { estimateTotal, eur, hoursLabel, monthRating, MONTHS, MONTHS_LONG, timeDiffLabel } from "@/lib/logic";
import { tripMonth, useStore, type Vote, type Who } from "@/lib/store";
import { Avatar, Confetti, Empty, Heart, Modal, Photo, Segmented, Title } from "@/components/ui";

const VOTE_LABEL: Record<Vote, string> = { yes: "Yes please", maybe: "Maybe", no: "Not for us" };
const CHECKS = [
  { id: "passports", t: "Passports valid 6 months after return, names match tickets" },
  { id: "visas", t: "Visas or travel authorisations done" },
  { id: "booked-flights", t: "Flights booked" },
  { id: "booked-stays", t: "Stays booked (and mentioned it's a honeymoon)" },
  { id: "insurance", t: "Travel insurance" },
  { id: "health", t: "Vaccines and meds checked" },
  { id: "money", t: "Cards that work abroad, a little local cash" },
  { id: "esim", t: "eSIM or roaming sorted" },
];

export default function Shortlist() {
  const { state, set, vote, toast, tripFor } = useStore();
  const [view, setView] = useState<"list" | "board" | "spots">("list");
  const [compare, setCompare] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [fire, setFire] = useState(0);
  const trip = tripFor("shortlist");
  const nights = (trip.on && trip.nights) || 10;
  const level = trip.on ? trip.level : "mid";
  const month = (trip.on && tripMonth(trip)) || 7;

  const dests = Object.keys(state.hearts)
    .filter((k) => k.startsWith("dest:"))
    .map((k) => byId(k.slice(5)))
    .filter((d): d is Destination => !!d);
  const spots = Object.entries(state.saved).filter(([k]) => !k.startsWith("dest:"));

  const score = (id: string) => {
    const v = state.votes[id] ?? {};
    const pts = { yes: 2, maybe: 1, no: -2 };
    return (v.sarah ? pts[v.sarah] * 1.5 : 0) + (v.cedric ? pts[v.cedric] : 0) - (state.vetoes[id] ? 100 : 0);
  };
  const ranked = [...dests].sort((a, b) => score(b.id) - score(a.id));

  const choose = (d: Destination) => {
    set((s) => ({ ...s, finalChoice: d.id }));
    setFire((f) => f + 1);
    toast(`${d.name} it is! Bridezilla approved.`);
  };

  if (!dests.length && !spots.length) {
    return (
      <div>
        <Title kicker="Shortlist and dream board">Our shortlist</Title>
        <Empty title="No hearts yet" body="Bridezilla is waiting. Tap the heart on any place, hotel, cafe or activity and it lands here." action={<Link href="/explore" className="btn btn-primary">Go exploring</Link>} />
      </div>
    );
  }

  const cmp = compare.map((id) => byId(id)!).filter(Boolean);

  return (
    <div className="space-y-6">
      <Confetti fire={fire} />
      <Title kicker="Shortlist, votes and the big decision" sub="Each of you votes. Sarah's vote counts one and a half, and she holds the royal veto. Cédric holds... his opinions.">
        Our shortlist
      </Title>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="View" value={view} onChange={setView} options={[{ value: "list", label: `Places (${dests.length})` }, { value: "board", label: "Dream board" }, { value: "spots", label: `Saved spots (${spots.length})` }]} />
        {compare.length >= 2 && <button className="btn btn-accent" onClick={() => setOpen(true)}>Compare {compare.length}</button>}
        {compare.length > 0 && compare.length < 2 && <span className="text-sm text-muted">Pick one more to compare</span>}
      </div>

      {view === "list" && (
        <div className="space-y-3">
          {ranked.map((d, i) => {
            const v = state.votes[d.id] ?? {};
            const vetoed = !!state.vetoes[d.id];
            return (
              <div key={d.id} className={`card grid gap-4 overflow-hidden md:grid-cols-[200px_1fr] ${vetoed ? "opacity-60" : ""}`}>
                <Photo title={d.wiki} alt={d.name} className="h-40 md:h-full" />
                <div className="space-y-3 p-4 md:pl-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      {i === 0 && !vetoed && score(d.id) > 0 && <span className="badge mb-1 bg-terra-100 text-terra-700">Front-runner</span>}
                      <h3 className="text-xl font-medium"><Link href={`/destinations/${d.id}`} className="hover:underline">{d.name}</Link></h3>
                      <p className="text-sm text-muted">
                        {eur(estimateTotal(d, nights, level))} for {nights} nights · {hoursLabel(d.flightHours)} · {monthRating(d, month) === "great" ? `ideal in ${MONTHS_LONG[month - 1]}` : `${monthRating(d, month)} in ${MONTHS_LONG[month - 1]}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 text-sm">
                        <input type="checkbox" checked={compare.includes(d.id)} disabled={!compare.includes(d.id) && compare.length >= 4}
                          onChange={(e) => setCompare((c) => (e.target.checked ? [...c, d.id] : c.filter((x) => x !== d.id)))} /> Compare
                      </label>
                      <Heart size="sm" id={`dest:${d.id}`} item={{ label: d.name, kind: "destination", href: `/destinations/${d.id}` }} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4">
                    {(["sarah", "cedric"] as Who[]).map((w) => (
                      <div key={w} className="flex items-center gap-2">
                        <Avatar who={w} small />
                        {state.active === w ? (
                          <div className="flex gap-1">
                            {(["yes", "maybe", "no"] as Vote[]).map((x) => (
                              <button key={x} className="chip !px-2.5 !py-1 text-xs" aria-pressed={v[w] === x} onClick={() => vote(d.id, x)}>{VOTE_LABEL[x]}</button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-muted">{v[w] ? VOTE_LABEL[v[w]!] : "hasn't voted"}</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {state.active === "sarah" && (
                      <button className="btn btn-ghost !py-1.5 text-sm" onClick={() => { set((s) => ({ ...s, vetoes: { ...s.vetoes, [d.id]: !vetoed } })); if (!vetoed) toast("ROAR. Royal veto applied."); }}>
                        {vetoed ? "Lift the veto" : "Royal veto"}
                      </button>
                    )}
                    {state.active === "cedric" && (
                      <button className="btn btn-ghost !py-1.5 text-sm" onClick={() => { vote(d.id, v.sarah ?? "yes"); toast(v.sarah && v.sarah !== "yes" ? "Wise. Very wise." : "Yes, my love. Noted."); }}>
                        Agree with Sarah
                      </button>
                    )}
                    {!vetoed && <button className="btn btn-accent !py-1.5 text-sm" onClick={() => choose(d)}>{state.finalChoice === d.id ? "Our choice ✓" : "We choose this!"}</button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === "board" && (
        <div className="columns-2 gap-3 md:columns-3">
          {dests.map((d, i) => (
            <Link key={d.id} href={`/destinations/${d.id}`} className="group relative mb-3 block overflow-hidden rounded-3xl break-inside-avoid">
              <Photo title={d.wiki} alt={d.name} className={i % 3 === 0 ? "h-72" : i % 3 === 1 ? "h-52" : "h-60"} />
              <div className="fade-bottom absolute inset-x-0 bottom-0 h-1/2 opacity-80" />
              <span className="script absolute bottom-3 left-4 text-3xl text-white drop-shadow">{d.name.split(" ")[0]}</span>
            </Link>
          ))}
        </div>
      )}

      {view === "spots" && (
        spots.length === 0 ? <Empty title="No spots yet" body="Open a guide's See & do, Eat & drink or Stay tab and heart the places you like." /> : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {spots.map(([k, s]) => (
              <li key={k} className="card flex items-start justify-between gap-2 p-4">
                <Link href={s.href}>
                  <span className="badge bg-sage-100 text-sage-800">{s.kind}</span>
                  <p className="mt-1 font-medium">{s.label}</p>
                  {s.note && <p className="text-sm text-muted">{s.note}</p>}
                </Link>
                <Heart size="sm" id={k} item={s} />
              </li>
            ))}
          </ul>
        )
      )}

      <section className="card p-6">
        <h2 className="script mb-3 text-3xl text-terra-500">Before you fly</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {CHECKS.map((c) => {
            const on = !!state.checklist[c.id];
            return (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-sage-50">
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => { set((s) => ({ ...s, checklist: { ...s.checklist, [c.id]: !on } })); if (!on && c.id === "booked-flights") { setFire((f) => f + 1); toast("Flights booked! It's really happening."); } }} />
                  <span className={`grid h-6 w-6 place-items-center rounded-full border-2 transition ${on ? "border-sage-600 bg-sage-600" : "border-sage-300"}`}>
                    {on && <svg viewBox="0 0 24 24" className="h-4 w-4 animate-pop text-white" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg>}
                  </span>
                  <span className={on ? "text-muted line-through" : ""}>{c.t}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <Modal open={open} onClose={() => setOpen(false)} title="Side by side" wide>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr><th />{cmp.map((d) => <th key={d.id} className="p-2 text-left text-base font-medium">{d.name}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-sage-100">
              {[
                { k: `Total, ${nights} nights`, f: (d: Destination) => eur(estimateTotal(d, nights, level)) },
                { k: "Flight", f: (d: Destination) => `${hoursLabel(d.flightHours)} ${d.direct ? "direct" : "1 stop"}` },
                { k: "Jet lag", f: (d: Destination) => timeDiffLabel(d.timeDiff) },
                { k: `In ${MONTHS_LONG[month - 1]}`, f: (d: Destination) => monthRating(d, month) },
                { k: "Best months", f: (d: Destination) => [...d.bestMonths].sort((a, b) => a - b).map((m) => MONTHS[m - 1]).join(", ") },
                { k: "Beach", f: (d: Destination) => "●".repeat(d.vibes.beach ?? 0) || "–" },
                { k: "Culture", f: (d: Destination) => "●".repeat(d.vibes.culture ?? 0) || "–" },
                { k: "Food", f: (d: Destination) => "●".repeat(d.vibes.food ?? 0) || "–" },
                { k: "Adventure", f: (d: Destination) => "●".repeat(d.vibes.adventure ?? 0) || "–" },
                { k: "Romance", f: (d: Destination) => "●".repeat(d.vibes.romance ?? 0) || "–" },
                { k: "Watch out", f: (d: Destination) => d.watchOut[0] ?? "–" },
              ].map((r) => (
                <tr key={r.k}><td className="p-2 text-muted">{r.k}</td>{cmp.map((d) => <td key={d.id} className="tabular p-2 text-sage-800">{r.f(d)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}
