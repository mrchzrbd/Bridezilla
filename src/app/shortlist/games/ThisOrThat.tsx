"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { VIBE_FR, type Vibe } from "@/data/types";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { Avatar, Confetti, Ring, cx } from "@/components/ui";
import { DILEMMAS, type Dilemma } from "@/data/dilemmas";
import { GameHeader, Progress, useGames } from "./shared";

type AB = "a" | "b";
const N = DILEMMAS.length;
const count = (r?: Record<string, AB>) => (r ? DILEMMAS.filter((q) => r[q.id]).length : 0);

/** Vibes a set of answers leans toward, strongest first. */
export function vibesOf(...answers: (Record<string, AB> | undefined)[]) {
  const w = new Map<Vibe, number>();
  for (const r of answers) {
    if (!r) continue;
    for (const q of DILEMMAS) {
      const a = r[q.id];
      for (const v of a ? (q[a].vibes ?? []) : []) w.set(v, (w.get(v) ?? 0) + 1);
    }
  }
  return [...w].sort((a, b) => b[1] - a[1]).map(([v]) => v);
}

export function ThisOrThat({ onBack }: { onBack: () => void }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { mine, theirs, save, me, partner } = useGames();
  const [fire, setFire] = useState(0);
  const [review, setReview] = useState(false);
  const myDone = count(mine.tot) === N;
  const guessDone = count(mine.guess) === N;
  const mode: "me" | "guess" | "done" = !myDone ? "me" : !guessDone && partner ? "guess" : "done";
  const answers = mode === "guess" ? mine.guess : mine.tot;
  const q = DILEMMAS.find((d) => !answers?.[d.id]);
  const step = count(answers);

  const pick = (v: AB) => {
    if (!q) return;
    const key = mode === "guess" ? "guess" : "tot";
    const last = step === N - 1;
    save(
      (g) => ({ [key]: { ...(g[key] ?? {}), [q.id]: v } }),
      last ? (key === "tot" ? { en: "finished This or That", fr: "a fini Ceci ou cela" } : { en: `guessed ${partner?.name ?? "their partner"}'s answers`, fr: `a deviné les réponses de ${partner?.name ?? "l'autre"}` }) : undefined,
    );
    if (last && (key === "guess" || !partner)) setFire(Date.now());
  };

  useEffect(() => {
    if (mode === "done") return;
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (e.key === "ArrowLeft") pick("a");
      if (e.key === "ArrowRight") pick("b");
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const restart = () => save(() => ({ tot: {}, guess: {} }));
  const back = () => {
    const prev = [...DILEMMAS].reverse().find((d) => answers?.[d.id]);
    if (!prev) return;
    const key = mode === "guess" ? "guess" : "tot";
    save((g) => {
      const next = { ...(g[key] ?? {}) };
      delete next[prev.id];
      return { [key]: next };
    });
  };

  if (!me) return null;

  if (mode !== "done" && q) {
    const who = mode === "guess" ? partner! : me;
    return (
      <div className="mx-auto max-w-[720px]">
        <GameHeader
          onBack={onBack}
          title={mode === "me" ? tr("This or that?", "Ceci ou cela ?") : tr(`What would ${partner!.name} pick?`, `Que choisirait ${partner!.name} ?`)}
          sub={mode === "me" ? tr("Go with your gut. Your answers stay hidden until you've both played.", "Suivez votre instinct. Vos réponses restent cachées jusqu'à ce que vous ayez joué tous les deux.") : tr("Round 2: guess their answers. Points for every one you get right.", "Manche 2 : devinez ses réponses. Un point par bonne réponse.")}
        />
        <div className="mb-5 flex items-center gap-3">
          <Avatar name={who.name} tone={who.id === s.travellers[0].id ? "clay" : "sage"} size={30} />
          <div className="flex-1"><Progress value={step} max={N} /></div>
          <span className="num text-[14.5px] text-ink-3">{step + 1}/{N}</span>
        </div>
        <div key={q.id + mode} className="grid grid-cols-2 gap-3 md:gap-5" style={{ animation: "fade-up 280ms both" }}>
          <Option side={q.a} onClick={() => pick("a")} lang={lang} tone="sage" />
          <Option side={q.b} onClick={() => pick("b")} lang={lang} tone="clay" />
        </div>
        <div className="mt-5 flex items-center justify-between text-[14px] text-ink-3">
          <button className="btn btn-ghost btn-sm" onClick={back} disabled={step === 0}><Icon name="undo" size={16} /> {tr("Previous", "Précédent")}</button>
          <span className="hidden md:inline">{tr("← and → work too", "← et → marchent aussi")}</span>
        </div>
      </div>
    );
  }

  // Results
  const partnerDone = !!theirs && count(theirs.tot) === N;
  const agree = partnerDone ? DILEMMAS.filter((d) => mine.tot?.[d.id] === theirs!.tot?.[d.id]).length : 0;
  const iKnow = partnerDone ? DILEMMAS.filter((d) => mine.guess?.[d.id] && mine.guess[d.id] === theirs!.tot?.[d.id]).length : null;
  const theyKnow = partnerDone && count(theirs!.guess) === N ? DILEMMAS.filter((d) => theirs!.guess?.[d.id] === mine.tot?.[d.id]).length : null;
  const shared = vibesOf(mine.tot, partnerDone ? theirs!.tot : undefined).slice(0, 3);
  const vibeName = (v: Vibe) => (lang === "fr" ? VIBE_FR[v] : v[0].toUpperCase() + v.slice(1));
  const verdict = (n: number) =>
    n >= 17 ? tr("Basically the same person", "Quasiment la même personne") : n >= 13 ? tr("Beautifully in sync", "Joliment en phase") : n >= 9 ? tr("Opposites who attract", "Les contraires s'attirent") : tr("Plenty to talk about over dinner", "De quoi discuter au dîner");

  return (
    <div className="mx-auto max-w-[860px]">
      <GameHeader onBack={onBack} title={tr("This or that: results", "Ceci ou cela : résultats")} right={<button className="btn btn-secondary btn-sm" onClick={restart}><Icon name="undo" size={16} /> {tr("Play again", "Rejouer")}</button>} />
      {!partnerDone ? (
        <div className="card p-6 text-center md:p-10">
          <p className="text-[44px]">⏳</p>
          <p className="display mt-2 text-[26px]">{tr(`Now it's ${partner?.name ?? "your partner"}'s turn`, `Au tour de ${partner?.name ?? "l'autre"}`)}</p>
          <p className="mx-auto mt-2 max-w-[460px] text-[15.5px] text-ink-3">{tr("Your answers are saved and hidden. As soon as they've played on their phone, you'll both see where you agree.", "Vos réponses sont enregistrées et cachées. Dès que l'autre aura joué sur son téléphone, vous verrez tous les deux où vous êtes d'accord.")}</p>
          {shared.length > 0 && <p className="mt-5 text-[15.5px]">{tr("Your vibe so far:", "Votre vibe pour l'instant :")} <b>{shared.map(vibeName).join(" · ")}</b></p>}
        </div>
      ) : (
        <>
          <div className="bg-grain-clay grid gap-6 rounded-[var(--radius-xl)] p-6 text-ivory md:grid-cols-[auto_1fr] md:items-center md:p-9">
            <Ring value={agree / N} size={132} stroke={10} tone="sage">
              <span className="display num text-[38px] text-ivory">{Math.round((agree / N) * 100)}%</span>
            </Ring>
            <div>
              <p className="eyebrow text-ivory/75">{tr(`You agree on ${agree} of ${N}`, `D'accord sur ${agree} sur ${N}`)}</p>
              <h3 className="display mt-1 text-[34px] leading-tight italic">{verdict(agree)}</h3>
              <div className="mt-4 flex flex-wrap gap-2 text-[15px]">
                {iKnow != null && <span className="badge bg-white/15 text-ivory">{tr(`You know ${partner!.name}: ${iKnow}/${N}`, `Vous connaissez ${partner!.name} : ${iKnow}/${N}`)}</span>}
                {theyKnow != null && <span className="badge bg-white/15 text-ivory">{tr(`${partner!.name} knows you: ${theyKnow}/${N}`, `${partner!.name} vous connaît : ${theyKnow}/${N}`)}</span>}
              </div>
              {shared.length > 0 && (
                <p className="mt-4 text-[16px]">
                  {tr("Your honeymoon vibe:", "Votre vibe de lune de miel :")} <b>{shared.map(vibeName).join(" · ")}</b>{" "}
                  <Link href="/discover" className="underline">{tr("See places that fit", "Voir les destinations qui collent")}</Link>
                </p>
              )}
            </div>
          </div>
          <div className="mt-6 flex items-center justify-between">
            <p className="font-semibold">{tr("Answer by answer", "Réponse par réponse")}</p>
            <button className="chip" aria-pressed={review} onClick={() => setReview((r) => !r)}>{tr("Only where you differ", "Seulement les désaccords")}</button>
          </div>
          <ul className="mt-3 space-y-2.5">
            {DILEMMAS.filter((d) => !review || mine.tot?.[d.id] !== theirs!.tot?.[d.id]).map((d) => (
              <ResultRow key={d.id} d={d} mine={mine.tot?.[d.id]} theirs={theirs!.tot?.[d.id]} guess={mine.guess?.[d.id]} names={[me.name, partner!.name]} lang={lang} />
            ))}
          </ul>
        </>
      )}
      <Confetti fire={fire} />
    </div>
  );
}

function Option({ side, onClick, lang, tone }: { side: Dilemma["a"]; onClick: () => void; lang: "en" | "fr"; tone: "sage" | "clay" }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "group card flex aspect-[4/5] flex-col items-center justify-center gap-4 p-4 text-center transition-[transform,box-shadow] duration-200 ease-[var(--ease-spring)] hover:-translate-y-1 hover:shadow-[var(--shadow-3)] active:scale-95 md:aspect-[5/4]",
        tone === "sage" ? "hover:ring-2 hover:ring-sage-300" : "hover:ring-2 hover:ring-clay-300",
      )}
    >
      <span className="text-[64px] leading-none transition-transform duration-300 group-hover:scale-110 md:text-[76px]" aria-hidden>{side.emoji}</span>
      <span className="display text-[20px] leading-tight md:text-[24px]">{side[lang]}</span>
    </button>
  );
}

function ResultRow({ d, mine, theirs, guess, names, lang }: { d: Dilemma; mine?: AB; theirs?: AB; guess?: AB; names: [string, string]; lang: "en" | "fr" }) {
  const same = mine === theirs;
  const side = (v?: AB) => (v ? d[v] : null);
  const m = side(mine), t = side(theirs);
  return (
    <li className={cx("card flex flex-wrap items-center gap-3 p-3.5 text-[15.5px]", !same && "ring-1 ring-clay-200")}>
      <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-full", same ? "bg-sage-600 text-white" : "bg-clay-100 text-clay-700")}>
        <Icon name={same ? "check" : "x"} size={16} strokeWidth={3} />
      </span>
      {same ? (
        <span className="flex-1"><span className="mr-1.5">{m?.emoji}</span><b>{m?.[lang]}</b> <span className="text-ink-3">{lang === "fr" ? "pour vous deux" : "for both of you"}</span></span>
      ) : (
        <span className="flex-1">
          <span className="text-ink-3">{names[0]}:</span> {m?.emoji} {m?.[lang]} <span className="mx-1.5 text-ink-3">·</span> <span className="text-ink-3">{names[1]}:</span> {t?.emoji} {t?.[lang]}
        </span>
      )}
      {guess && <span className={cx("badge", guess === theirs ? "badge-sage" : "badge-plain")}>{guess === theirs ? (lang === "fr" ? "Bien deviné" : "Guessed right") : lang === "fr" ? "Raté" : "Missed"}</span>}
    </li>
  );
}
