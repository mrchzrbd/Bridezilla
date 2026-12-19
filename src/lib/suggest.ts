"use client";

import { useMemo } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import { VIBES, type Destination, type Vibe } from "@/data/types";
import { bestLevelFor, dname, fitParts, haystack, monthRating, norm, similarity, sumParts, type ScorePart } from "./logic";
import { useStore } from "./store";
import { monthClimate } from "./live";
import { fmtMoney } from "./i18n";
import type { IconName } from "@/components/Icon";
import type { Lang, SharedState } from "./model";
import { DILEMMAS } from "@/data/dilemmas";

const DILEMMA_VIBES: Record<string, Record<"a" | "b", Vibe[]>> = Object.fromEntries(DILEMMAS.map((q) => [q.id, { a: q.a.vibes ?? [], b: q.b.vibes ?? [] }]));

/**
 * "For you": a ranking that learns from what the two of them actually do.
 *
 * 1. Hard facts: is the trip month good there, does it fit the budget at some
 *    comfort level, is the trip long enough for the distance.
 * 2. Taste: every yes, match, shortlist and rank pulls the vibe profile toward
 *    a place; every "not for us" and veto pushes it away.
 * 3. People: a partner's yes is a strong signal, long-flight preferences and
 *    the must-haves / never lists from the profiles count too.
 * Visas never lower a score (Marc's rule); they are shown, not used to hide.
 */

export interface Reason {
  icon: IconName;
  text: string;
  tone: "sage" | "clay" | "plain";
}
export interface Pick {
  d: Destination;
  score: number;
  reasons: Reason[];
  /** every factor behind the score, for "Why 87%?" */
  parts: ScorePart[];
}
export interface Taste {
  signals: number;
  likes: Vibe[];
  avoids: Vibe[];
}

function tasteVector(s: SharedState) {
  const w = new Map<string, number>();
  const add = (id: string, n: number) => BY_ID[id] && w.set(id, (w.get(id) ?? 0) + n);
  for (const [id, who] of Object.entries(s.hearts)) add(id, who.length >= 2 ? 3 : 1);
  for (const [id, who] of Object.entries(s.passes ?? {})) add(id, -1 * who.length);
  for (const id of s.shortlist) add(id, 1);
  for (const list of Object.values(s.rankings)) list.forEach((id, i) => add(id, Math.max(0, 1.5 - i * 0.3)));
  for (const list of Object.values(s.vetoes)) for (const id of list) add(id, -2);
  const vec = VIBES.map(() => 0);
  let signals = 0;
  for (const [id, n] of w) {
    if (id.startsWith("vibe:")) {
      vec[VIBES.indexOf(id.slice(5) as Vibe)] += n * 2;
      continue;
    }
    signals += Math.abs(n) > 0 ? 1 : 0;
    const d = BY_ID[id];
    VIBES.forEach((v, i) => (vec[i] += n * ((d.vibes[v] ?? 0) - 2)));
  }
  // "This or that" answers from the Together games lean the taste too
  for (const g of Object.values(s.games ?? {})) {
    const answers = Object.entries(g.tot ?? {});
    if (answers.length >= 5) signals += 1;
    for (const [qid, ab] of answers) for (const v of DILEMMA_VIBES[qid]?.[ab] ?? []) vec[VIBES.indexOf(v)] += 1.5;
  }
  return { vec, signals, weights: w };
}

function cos(a: number[], b: number[]) {
  const dot = a.reduce((s, v, i) => s + v * b[i], 0);
  const m = (v: number[]) => Math.sqrt(v.reduce((s, n) => s + n * n, 0));
  return dot / (m(a) * m(b) || 1);
}

export function rankForYou(s: SharedState, meId: string | null, lang: Lang): { picks: Pick[]; taste: Taste } {
  const tr = (en: string, fr: string) => (lang === "fr" ? fr : en);
  const month = s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7;
  const monthName = new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", { month: "long" }).format(new Date(2027, month - 1, 1));
  const { vec, signals, weights } = tasteVector(s);
  const learned = signals >= 2;
  const liked = [...weights].filter(([id, n]) => !id.startsWith("vibe:") && n > 0).map(([id]) => BY_ID[id]);
  const partner = s.travellers.find((t) => t.id !== meId);
  const flightPref = s.travellers.map((t) => t.longFlights);

  const picks = ALL.map((d) => {
    const parts = fitParts(d, { month, nights: s.trip.nights, budget: s.trip.budget });
    const reasons: Reason[] = [];
    const add = (en: string, fr: string, pts: number) => pts && parts.push({ label: { en, fr }, pts: Math.round(pts), source: "editorial" });

    if (learned) {
      const centred = VIBES.map((v) => (d.vibes[v] ?? 0) - 2);
      add(`Your taste, learned from ${signals} yes/no choices`, `Vos goûts, appris de ${signals} choix`, cos(vec, centred) * 28);
    }
    if (flightPref.includes("avoid") && d.flightHours > 8) add(`${Math.round(d.flightHours)}h flight, and one of you avoids long flights`, `${Math.round(d.flightHours)} h de vol, et l'un de vous évite les longs vols`, -14);
    else if (flightPref.includes("prefer-short") && d.flightHours > 8) add(`${Math.round(d.flightHours)}h flight, you prefer shorter`, `${Math.round(d.flightHours)} h de vol, vous préférez plus court`, -6);

    const partnerYes = partner && (s.hearts[d.id] ?? []).includes(partner.id) && !(s.hearts[d.id] ?? []).includes(meId ?? "");
    if (partnerYes) add(`${partner!.name} said yes`, `${partner!.name} a dit oui`, 18);
    const passedByMe = meId && (s.passes?.[d.id] ?? []).includes(meId);
    if (passedByMe) add("You said not for us", "Vous avez dit non", -40);

    // reasons, most persuasive first, three at most
    // must-haves and never-agains from the profiles, matched against everything we know about the place
    for (const t of s.travellers) {
      for (const m of t.must) if (m.trim().length > 2 && haystack(d).includes(norm(m.trim()))) {
        add(`Has ${m.trim().toLowerCase()} (${t.name}'s must-have)`, `${m.trim()} (indispensable de ${t.name})`, 6);
        reasons.push({ icon: "check", text: tr(`Has ${m.trim().toLowerCase()}`, `${m.trim()} : oui`), tone: "sage" });
      }
      for (const n of t.never) if (n.trim().length > 2 && haystack(d).includes(norm(n.trim()))) add(`Has ${n.trim().toLowerCase()} (on ${t.name}'s never list)`, `${n.trim()} (dans les « jamais » de ${t.name})`, -12);
    }
    if (partnerYes) reasons.unshift({ icon: "heart", text: tr(`${partner!.name} said yes`, `${partner!.name} a dit oui`), tone: "clay" });
    if (learned && reasons.length < 3) {
      const twin = liked.filter((x) => x.id !== d.id).map((x) => ({ x, sim: similarity(d, x) })).sort((a, b) => b.sim - a.sim)[0];
      if (twin && twin.sim > 0.93) reasons.push({ icon: "sparkle", text: tr(`Like ${dname(twin.x, lang)}`, `Comme ${dname(twin.x, lang)}`), tone: "sage" });
    }
    const r = monthRating(d, month);
    const mc = monthClimate(d, month);
    const facts = mc ? ` · ${Math.round(mc.hi)}°, ${mc.rain} mm` : "";
    if (r === "great") reasons.push({ icon: "sun", text: tr(`Great in ${monthName}${facts}`, `Idéal en ${monthName}${facts}`), tone: "sage" });
    if (r === "avoid") {
      const why = mc?.issues.includes("wet") ? tr("Rainy", "Pluvieux") : mc?.issues.includes("hot") ? tr("Very hot", "Très chaud") : mc?.issues.includes("cold") ? tr("Chilly", "Frais") : tr("Off-season", "Hors saison");
      reasons.push({ icon: "cloud", text: `${why} ${tr("in", "en")} ${monthName}${facts}`, tone: "plain" });
    }
    const lvl = bestLevelFor(d, s.trip.nights, s.trip.budget);
    if (lvl === "luxury") reasons.push({ icon: "wallet", text: tr("Luxe within budget", "Luxe dans le budget"), tone: "sage" });
    else if (lvl) reasons.push({ icon: "wallet", text: tr(`Fits ${fmtMoney(s.trip.budget, lang)}`, `Tient dans ${fmtMoney(s.trip.budget, lang)}`), tone: "plain" });
    if (d.flightHours <= 4 && d.direct) reasons.push({ icon: "plane", text: tr(`${Math.round(d.flightHours)}h direct`, `${Math.round(d.flightHours)} h direct`), tone: "plain" });

    return { d, score: sumParts(parts), reasons: reasons.slice(0, 3), parts };
  }).sort((a, b) => b.score - a.score);

  const ranked = VIBES.map((v, i) => ({ v, n: vec[i] })).sort((a, b) => b.n - a.n);
  return {
    picks,
    taste: {
      signals,
      likes: learned ? ranked.filter((x) => x.n > 0).slice(0, 3).map((x) => x.v) : [],
      avoids: learned ? ranked.filter((x) => x.n < 0).slice(-2).map((x) => x.v) : [],
    },
  };
}

export function useForYou() {
  const { s, me, lang } = useStore();
  return useMemo(() => rankForYou(s, me?.id ?? null, lang), [s, me?.id, lang]);
}
