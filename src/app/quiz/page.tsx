"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DESTINATIONS } from "@/data/destinations";
import type { Vibe } from "@/data/types";
import { matchScore } from "@/lib/logic";
import { useStore } from "@/lib/store";
import { DestinationCard } from "@/components/DestinationCard";
import { Confetti, Title } from "@/components/ui";
import { Sprig } from "@/components/Botanical";

type W = Partial<Record<Vibe, number>>;
const Q: { q: string; a: { t: string; w: W }[] }[] = [
  { q: "Day one of married life. You wake up and...", a: [
    { t: "Step straight into a turquoise lagoon", w: { beach: 3, romance: 2 } },
    { t: "Open the curtains on a mountain", w: { mountain: 3, nature: 2 } },
    { t: "Hunt down the city's best croissant", w: { city: 2, food: 2 } },
    { t: "Hear lions outside the tent", w: { wildlife: 3, adventure: 2 } },
  ] },
  { q: "Pick a drink", a: [
    { t: "Coconut, straight from the tree", w: { beach: 2, remote: 1 } },
    { t: "Natural wine at a tiny bar", w: { food: 3, city: 1 } },
    { t: "Matcha after a temple visit", w: { culture: 3, wellness: 1 } },
    { t: "Whatever the bartender suggests at 2 am", w: { nightlife: 3, city: 1 } },
  ] },
  { q: "Cédric suggests a 6-hour hike. Sarah says...", a: [
    { t: "Love it, pack the snacks", w: { adventure: 3, mountain: 2 } },
    { t: "Only if it ends at a spa", w: { wellness: 3, romance: 1 } },
    { t: "Hike? Darling, we're on our honeymoon", w: { beach: 2, wellness: 2 } },
    { t: "Make it a market walk", w: { food: 2, culture: 2 } },
  ] },
  { q: "How far are you willing to fly?", a: [
    { t: "Two hours, max. We're tired.", w: { romance: 1 } },
    { t: "Half a day is fine", w: { culture: 1 } },
    { t: "The other side of the planet, please", w: { remote: 3 } },
    { t: "Don't care, surprise us", w: { adventure: 1 } },
  ] },
  { q: "The perfect dinner is...", a: [
    { t: "Barefoot on the sand, lanterns", w: { beach: 2, romance: 3 } },
    { t: "Twelve courses at a counter", w: { food: 3, culture: 1 } },
    { t: "Street food from five stalls", w: { food: 2, adventure: 1, city: 1 } },
    { t: "Fondue by a fire", w: { mountain: 2, romance: 2 } },
  ] },
  { q: "Choose a souvenir", a: [
    { t: "A tan", w: { beach: 3 } },
    { t: "A handmade rug or ceramic", w: { culture: 2, city: 1 } },
    { t: "A photo with an elephant", w: { wildlife: 3 } },
    { t: "Nothing. We were off-grid.", w: { remote: 3, nature: 2 } },
  ] },
  { q: "Your honeymoon pace", a: [
    { t: "Horizontal. Mostly.", w: { wellness: 3, beach: 1 } },
    { t: "A bit of everything", w: { culture: 1, food: 1, nature: 1 } },
    { t: "Packed. Sleep when we're 80.", w: { adventure: 2, city: 2 } },
    { t: "Slow mornings, wild afternoons", w: { nature: 2, adventure: 1 } },
  ] },
  { q: "Bridezilla's final non-negotiable", a: [
    { t: "A private pool", w: { romance: 2, wellness: 2 } },
    { t: "Something nobody we know has done", w: { remote: 2, adventure: 2 } },
    { t: "Incredible food every single day", w: { food: 3 } },
    { t: "History and beauty around every corner", w: { culture: 3 } },
  ] },
];

const PERSONAS: { v: Vibe; name: string; line: string }[] = [
  { v: "beach", name: "Barefoot Island Romantics", line: "Sand between the toes, phones on airplane mode." },
  { v: "food", name: "The Hungry Honeymooners", line: "You will plan your days around lunch. Correctly." },
  { v: "adventure", name: "Wild-at-Heart Explorers", line: "You want a story, not just a tan." },
  { v: "culture", name: "Romantic Culture Vultures", line: "Temples, palaces and long dinners in old squares." },
  { v: "mountain", name: "Peak Lovers", line: "Fresh air, big views, cosy evenings." },
  { v: "wellness", name: "Professional Relaxers", line: "Massages are a valid itinerary." },
  { v: "wildlife", name: "Safari Sweethearts", line: "Sunrise game drives and champagne in the bush." },
  { v: "city", name: "City Slickers in Love", line: "Rooftops, galleries and bars with no sign on the door." },
  { v: "remote", name: "Off-Grid Lovebirds", line: "The further from everyone, the better." },
  { v: "nightlife", name: "Party Till Sunrise", line: "Dancing first, breakfast at noon." },
];

export default function Quiz() {
  const { set, toast } = useStore();
  const [step, setStep] = useState(0);
  const [w, setW] = useState<W>({});
  const [fire, setFire] = useState(0);
  const done = step >= Q.length;

  const result = useMemo(() => {
    const top = (Object.entries(w) as [Vibe, number][]).sort((a, b) => b[1] - a[1]);
    const vibes = top.slice(0, 3).map(([v]) => v);
    const persona = PERSONAS.find((p) => p.v === vibes[0]) ?? PERSONAS[0];
    const matches = DESTINATIONS.map((d) => ({ d, s: matchScore(d, { vibes }) })).sort((a, b) => b.s - a.s).slice(0, 3);
    return { vibes, persona, matches };
  }, [w]);

  const pick = (add: W) => {
    setW((cur) => {
      const n = { ...cur };
      (Object.entries(add) as [Vibe, number][]).forEach(([k, v]) => (n[k] = (n[k] ?? 0) + v));
      return n;
    });
    const next = step + 1;
    setStep(next);
    if (next === Q.length) {
      setFire((f) => f + 1);
      set((s) => ({ ...s, quizResult: null }));
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Confetti fire={fire} />
      <Title kicker="Two minutes, zero stress" sub="Answer together or separately. There are no wrong answers, except the ones Bridezilla disagrees with.">
        What kind of honeymooners are you?
      </Title>
      {!done ? (
        <div key={step} className="card animate-rise p-6 md:p-8">
          <div className="mb-4 flex items-center gap-2" aria-label={`Question ${step + 1} of ${Q.length}`}>
            {Q.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-terra-400" : "bg-sage-100"}`} />)}
          </div>
          <h2 className="script mb-6 text-4xl text-terra-500">{Q[step].q}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {Q[step].a.map((a) => (
              <button key={a.t} onClick={() => pick(a.w)} className="card px-5 py-4 text-left text-lg transition hover:-translate-y-0.5 hover:border-sage-400">
                {a.t}
              </button>
            ))}
          </div>
          {step > 0 && <button className="mt-5 text-sm text-muted underline" onClick={() => { setStep(0); setW({}); }}>Start over</button>}
        </div>
      ) : (
        <div className="animate-rise space-y-6">
          <div className="card relative overflow-hidden p-8 text-center">
            <Sprig className="absolute -left-6 -top-4 w-40 text-sage-300" />
            <Sprig flip className="absolute -right-6 -top-4 w-40 text-sage-300" />
            <p className="label">You are</p>
            <h2 className="script text-5xl text-terra-500 md:text-6xl">{result.persona.name}</h2>
            <p className="mt-2 text-lg text-muted">{result.persona.line}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href={`/explore?vibe=${result.vibes[0]}`} className="btn btn-primary">See every match</Link>
              <button className="btn btn-ghost" onClick={() => { setStep(0); setW({}); toast("Fresh start. Different answers this time, Cédric?"); }}>Take it again</button>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {result.matches.map(({ d, s }) => <DestinationCard key={d.id} d={d} score={s} compact />)}
          </div>
        </div>
      )}
    </div>
  );
}
