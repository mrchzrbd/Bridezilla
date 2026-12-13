"use client";

import Link from "next/link";
import { useMemo } from "react";
import { DESTINATIONS, byId } from "@/data/destinations";
import { VIBES, VIBE_LABELS } from "@/data/types";
import { daysUntil, eur, matchScore, WEDDING_DATE } from "@/lib/logic";
import { tripMonth, useStore } from "@/lib/store";
import { DestinationCard } from "@/components/DestinationCard";
import { Branch, Sprig, VibeIcon } from "@/components/Botanical";
import { PopNumber } from "@/components/ui";
import { useRouter } from "next/navigation";

const STAGES = ["Dream", "Shortlist", "Decide", "Book", "Pack"];

function countdownLine(days: number) {
  if (days > 300) return "Plenty of time. Bridezilla still wants a plan by Tuesday.";
  if (days > 150) return "The perfect moment to dream big and book smart.";
  if (days > 60) return "Flights should be booked by now. Just saying.";
  if (days > 0) return "Almost there. Is the swimsuit packed?";
  return "Congratulations, Mr and Mrs!";
}

export default function Home() {
  const { state, tripFor } = useStore();
  const router = useRouter();
  const trip = tripFor("home");
  const month = trip.on ? tripMonth(trip) ?? 7 : 7;
  const nights = (trip.on && trip.nights) || 10;
  const level = trip.on ? trip.level : "mid";
  const top = useMemo(() => {
    const scored = DESTINATIONS.map((d) => ({ d, s: matchScore(d, { month, nights, budget: trip.on ? trip.budget : null }) }))
      // ties broken by romance, then by shorter flights
      .sort((a, b) => b.s - a.s || (b.d.vibes.romance ?? 0) - (a.d.vibes.romance ?? 0) || a.d.flightHours - b.d.flightHours);
    // a mix: the best in Europe, the best further away, then the next best overall
    const eu = scored.find((x) => x.d.europe);
    const far = scored.find((x) => !x.d.europe);
    const picks = [eu, far].filter(Boolean) as typeof scored;
    const third = scored.find((x) => !picks.includes(x));
    return [...picks, ...(third ? [third] : [])].sort((a, b) => b.s - a.s);
  }, [month, nights, trip.on, trip.budget]);
  const days = daysUntil(WEDDING_DATE);
  const hearts = Object.keys(state.hearts).length;
  const voted = Object.keys(state.votes).length;
  const stage = state.checklist["booked-flights"] ? 3 : state.finalChoice ? 2 : voted ? 2 : hearts ? 1 : 0;
  const me = state.profiles[state.active];
  const final = state.finalChoice ? byId(state.finalChoice) : null;
  const passportsMissing = !state.profiles.sarah.passports.length || !state.profiles.cedric.passports.length;

  return (
    <div className="space-y-10">
      {/* Welcome */}
      <section className="grain-gradient card relative overflow-hidden px-6 py-10 md:px-10">
        <Sprig className="absolute -right-6 -top-4 w-56 text-sage-400 opacity-80" />
        <Sprig flip className="absolute -bottom-6 -left-8 w-48 rotate-180 text-sage-300 opacity-70" />
        <p className="label">Welcome back, {me.name}</p>
        <h1 className="script mt-1 text-5xl leading-tight text-terra-500 md:text-7xl">
          Where to after <span className="whitespace-nowrap">&ldquo;I do&rdquo;?</span>
        </h1>
        <p className="mt-3 max-w-xl text-lg text-muted">
          Everything about your honeymoon in one calm place. Wander, heart what you love, and decide together.
          {state.active === "cedric" && " Cédric, your vote counts. Mostly."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/explore" className="btn btn-primary">Start exploring</Link>
          <button className="btn btn-ghost" onClick={() => router.push(`/destinations/${DESTINATIONS[Math.floor(Math.random() * DESTINATIONS.length)].id}`)}>
            Surprise me
          </button>
          <Link href="/quiz" className="btn btn-ghost">Take the quiz</Link>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white/80 p-4">
            <p className="label">Until the wedding</p>
            <p className="mt-1 text-3xl font-medium"><PopNumber value={Math.max(days, 0)} /> days</p>
            <p className="mt-1 text-sm text-muted">{countdownLine(days)}</p>
          </div>
          <div className="rounded-2xl bg-white/80 p-4">
            <p className="label">Hearted</p>
            <p className="mt-1 text-3xl font-medium"><PopNumber value={hearts} /> ideas</p>
            <p className="mt-1 text-sm text-muted">{hearts ? <Link className="underline" href="/shortlist">See your shortlist</Link> : "Tap a heart anywhere to save it."}</p>
          </div>
          <div className="rounded-2xl bg-white/80 p-4">
            <p className="label">Budget</p>
            <p className="mt-1 text-3xl font-medium tabular">{state.trip.budget ? eur(state.trip.budget) : "Not set"}</p>
            <p className="mt-1 text-sm text-muted"><Link className="underline" href="/budget">Play with the budget</Link></p>
          </div>
        </div>
      </section>

      {final && (
        <section className="card flex flex-col items-start gap-3 bg-terra-50 p-6 md:flex-row md:items-center">
          <span className="script text-4xl text-terra-500">It&apos;s decided!</span>
          <p className="text-lg">You chose <strong>{final.name}</strong>. Bridezilla approved.</p>
          <Link className="btn btn-accent md:ml-auto" href={`/destinations/${final.id}`}>Open the guide</Link>
        </section>
      )}

      {/* Progress */}
      <section aria-label="Progress">
        <ol className="flex flex-wrap gap-2">
          {STAGES.map((s, i) => (
            <li key={s} className={`chip ${i <= stage ? "chip-on" : ""}`}>
              <span className="tabular">{i + 1}</span> {s}
            </li>
          ))}
        </ol>
      </section>

      {/* Top matches */}
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="label">Top matches {trip.on && trip.startDate ? "for your dates" : "for late July"}</p>
            <h2 className="script text-4xl text-terra-500">Picked for you</h2>
          </div>
          <Link href="/explore" className="text-sm text-sage-700 underline">See all {DESTINATIONS.length} places</Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {top.map(({ d, s }) => (
            <DestinationCard key={d.id} d={d} month={month} nights={nights} level={level} score={s} />
          ))}
        </div>
      </section>

      {/* Ways in */}
      <section>
        <p className="label">Browse by vibe</p>
        <h2 className="script mb-4 text-4xl text-terra-500">What does your honeymoon feel like?</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {VIBES.map((v) => (
            <Link key={v} href={`/explore?vibe=${v}`} className="card flex flex-col items-center gap-2 px-3 py-5 text-center transition hover:-translate-y-0.5 hover:border-sage-400">
              <VibeIcon vibe={v} className="h-8 w-8 text-sage-600" />
              <span className="text-sm">{VIBE_LABELS[v]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { href: "/seasons", t: "Where is ideal when?", b: "Pick a week or month and see where the weather, sea and crowds are at their best." },
          { href: "/budget", t: "What can we afford?", b: "Slide the budget and see every place you can do comfortably, or in style." },
          { href: "/visas", t: "Passports and visas", b: "Live entry rules for both of you, titre de séjour included." },
        ].map((c) => (
          <Link key={c.href} href={c.href} className="card relative overflow-hidden p-6 transition hover:-translate-y-0.5">
            <Branch className="absolute -right-4 -top-6 h-32 text-sage-200" />
            <h3 className="script text-3xl text-terra-500">{c.t}</h3>
            <p className="mt-2 text-muted">{c.b}</p>
          </Link>
        ))}
      </section>

      {/* To-dos */}
      <section className="card p-6">
        <p className="label">Next steps</p>
        <h2 className="script mb-3 text-3xl text-terra-500">Gentle to-dos</h2>
        <ul className="space-y-2">
          {[
            passportsMissing && { href: "/profile", t: "Add both passports, so visa checks are personal" },
            !state.trip.budget && { href: "/budget", t: "Set a rough budget (you can change it any time)" },
            !state.trip.startDate && { href: "/seasons", t: "Choose roughly when you will leave" },
            hearts < 5 && { href: "/explore", t: "Heart at least five places that make you smile" },
            hearts >= 2 && !voted && { href: "/shortlist", t: "Vote on your shortlist together" },
            { href: "/profile", t: "Check passports are valid 6 months after the trip, and the name on tickets" },
          ]
            .filter(Boolean)
            .slice(0, 4)
            .map((x) => x as { href: string; t: string })
            .map((x) => (
              <li key={x.t}>
                <Link href={x.href} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-sage-50">
                  <span className="h-5 w-5 rounded-full border-2 border-sage-300" aria-hidden="true" />
                  {x.t}
                </Link>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
