"use client";

import { useState } from "react";
import Link from "next/link";
import { BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { dname, hoursLabel, tagline } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { Icon } from "@/components/Icon";
import { Confetti, Photo, cx } from "@/components/ui";
import { usePhoto } from "@/components/DestinationCard";
import { GameHeader, PHOTOGENIC, Progress, shuffle, useGames } from "./shared";

const ROUNDS = 10;

interface Round { answer: string; options: string[] }

function makeRounds(): Round[] {
  return shuffle(PHOTOGENIC)
    .slice(0, ROUNDS)
    .map((d) => {
      // distractors from the same part of the world make it a real guess
      const near = shuffle(PHOTOGENIC.filter((x) => x.id !== d.id && x.region === d.region && x.countryCode !== d.countryCode));
      const far = shuffle(PHOTOGENIC.filter((x) => x.id !== d.id && !near.includes(x)));
      const opts = [...near, ...far].slice(0, 3).map((x) => x.id);
      return { answer: d.id, options: shuffle([d.id, ...opts]) };
    });
}

export function PhotoQuiz({ onBack }: { onBack: () => void }) {
  const { tr, lang } = useT();
  const { s, update } = useStore();
  const { mine, theirs, save, me, partner } = useGames();
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [fire, setFire] = useState(0);

  if (!me) return null;
  const start = () => {
    setRounds(makeRounds());
    setI(0);
    setScore(0);
    setPicked(null);
  };

  const r = rounds?.[i];
  const finished = rounds && i >= rounds.length;

  if (!rounds || finished) {
    const best = mine.quiz?.best ?? null;
    const theirBest = theirs?.quiz?.best ?? null;
    return (
      <div className="mx-auto max-w-[720px]">
        <GameHeader onBack={onBack} title={tr("Where in the world?", "C'est où, ça ?")} sub={tr(`One photo, four guesses, ${ROUNDS} rounds. Every place is one you could actually go to.`, `Une photo, quatre réponses, ${ROUNDS} manches. Chaque endroit est une vraie destination possible.`)} />
        <div className="card p-6 text-center md:p-10">
          {finished ? (
            <>
              <p className="text-[52px]">{score >= 8 ? "🌍" : score >= 5 ? "🧭" : "🙈"}</p>
              <p className="display num mt-1 text-[46px] leading-none">{score}/{ROUNDS}</p>
              <p className="mt-2 text-[17px]">
                {score >= 9 ? tr("Globetrotter level. Respect.", "Niveau globe-trotteur. Respect.") : score >= 6 ? tr("Not bad at all, explorer.", "Pas mal du tout, l'explorateur.") : tr("Time to see more of the world, clearly.", "Il est clairement temps de voir le monde.")}
              </p>
            </>
          ) : (
            <p className="text-[52px]">📸</p>
          )}
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-[15px]">
            {best != null && <span className="badge badge-sage num">{tr(`Your best: ${best}/${ROUNDS}`, `Votre record : ${best}/${ROUNDS}`)}</span>}
            {partner && theirBest != null && <span className="badge badge-clay num">{tr(`${partner.name}'s best: ${theirBest}/${ROUNDS}`, `Record de ${partner.name} : ${theirBest}/${ROUNDS}`)}</span>}
          </div>
          {partner && theirBest != null && best != null && (
            <p className="mt-3 text-[15.5px] text-ink-3">
              {best > theirBest ? tr(`You're ahead of ${partner.name}. For now.`, `Vous menez devant ${partner.name}. Pour l'instant.`) : best < theirBest ? tr(`${partner.name} is ahead. Rematch?`, `${partner.name} mène. Revanche ?`) : tr("Dead heat. Tie-breaker?", "Égalité parfaite. Belle ?")}
            </p>
          )}
          <button className="btn btn-accent btn-lg mt-6" onClick={start}>
            <Icon name="play" size={16} /> {finished ? tr("Play again", "Rejouer") : tr("Start", "Commencer")}
          </button>
        </div>
        <Confetti fire={fire} />
      </div>
    );
  }

  const d = BY_ID[r!.answer];
  const right = picked === r!.answer;
  const hearted = (s.hearts[d.id] ?? []).includes(me.id);

  const choose = (id: string) => {
    if (picked) return;
    setPicked(id);
    if (id === r!.answer) setScore((n) => n + 1);
  };
  const next = () => {
    const n = i + 1;
    setPicked(null);
    setI(n);
    if (n >= rounds.length) {
      const finalScore = score;
      save((g) => ({ quiz: { best: Math.max(g.quiz?.best ?? 0, finalScore), plays: (g.quiz?.plays ?? 0) + 1, last: finalScore } }), finalScore > (mine.quiz?.best ?? -1) ? { en: `scored ${finalScore}/${ROUNDS} in Where in the world?`, fr: `a fait ${finalScore}/${ROUNDS} à C'est où, ça ?` } : undefined);
      if (finalScore >= 7) setFire(Date.now());
    }
  };

  return (
    <div className="mx-auto max-w-[720px]">
      <GameHeader onBack={() => setRounds(null)} title={tr("Where in the world?", "C'est où, ça ?")} right={<span className="badge badge-sage num mt-2 text-[15px]">{score} pts</span>} />
      <div className="mb-4 flex items-center gap-3">
        <div className="flex-1"><Progress value={i} max={rounds.length} /></div>
        <span className="num text-[14.5px] text-ink-3">{i + 1}/{rounds.length}</span>
      </div>
      <div key={d.id} style={{ animation: "fade-up 280ms both" }}>
        <QuizPhoto d={d} reveal={!!picked} />
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {r!.options.map((id) => {
            const o = BY_ID[id];
            const isAnswer = id === r!.answer;
            return (
              <button
                key={id}
                onClick={() => choose(id)}
                disabled={!!picked && !isAnswer && picked !== id}
                className={cx(
                  "card flex items-center gap-3 p-4 text-left text-[16.5px] font-medium transition-[transform,background,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-2)] disabled:opacity-50",
                  picked && isAnswer && "!bg-sage-600 !text-white",
                  picked === id && !isAnswer && "!bg-clay-500 !text-white",
                )}
                style={picked === id && !isAnswer ? { animation: "shake 400ms" } : undefined}
              >
                <span className="text-[22px]">{flag(o.countryCode)}</span>
                <span className="min-w-0 flex-1">
                  {dname(o, lang)}
                  <span className={cx("block text-[13.5px] font-normal", picked && (isAnswer || picked === id) ? "text-white/80" : "text-ink-3")}>{countryName(o.countryCode, lang)}</span>
                </span>
                {picked && isAnswer && <Icon name="check" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
        {picked && (
          <div className="card mt-4 flex flex-wrap items-center gap-3 p-4" style={{ animation: "fade-up 240ms both" }}>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{right ? tr("Correct!", "Bravo !") : tr(`It was ${dname(d, lang)}`, `C'était ${dname(d, lang)}`)}</p>
              <p className="text-[14.5px] text-ink-3">{tagline(d, lang)} · <Icon name="plane" size={13} className="inline" /> {hoursLabel(d.flightHours)}</p>
            </div>
            <button
              className={cx("btn btn-sm", hearted ? "btn-secondary" : "btn-ghost")}
              onClick={() => update((p) => {
                const list = p.hearts[d.id] ?? [];
                const hearts = { ...p.hearts, [d.id]: hearted ? list.filter((x) => x !== me.id) : [...list, me.id] };
                if (!hearts[d.id].length) delete hearts[d.id];
                return { ...p, hearts };
              })}
              aria-pressed={hearted}
            >
              <Icon name="heart" size={16} fill={hearted ? "currentColor" : "none"} className={hearted ? "text-clay-500" : ""} /> {hearted ? tr("Hearted", "Coup de cœur") : tr("I'd go", "J'irais bien")}
            </button>
            <Link href={`/destinations/${d.id}`} className="btn btn-ghost btn-sm" target="_blank">{tr("Guide", "Guide")}</Link>
            <button className="btn btn-primary btn-sm" onClick={next}>
              {i + 1 >= rounds.length ? tr("See my score", "Voir mon score") : tr("Next", "Suivante")} <Icon name="arrowRight" size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function QuizPhoto({ d, reveal }: { d: Destination; reveal: boolean }) {
  const { lang } = useT();
  const { data } = usePhoto(d, { width: 1280 });
  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-xl)] bg-linen shadow-[var(--shadow-2)] md:aspect-[16/10]">
      <Photo src={data?.src} alt="" className="absolute inset-0 h-full w-full" priority />
      {reveal && (
        <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-1.5 text-[15px] text-white backdrop-blur-md" style={{ animation: "fade-up 240ms both" }}>
          {flag(d.countryCode)} {dname(d, lang)}
        </span>
      )}
    </div>
  );
}
