"use client";

import { useState } from "react";
import { BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { dname, estimateTotal, hoursLabel } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { Icon } from "@/components/Icon";
import { Confetti, Photo, PopNumber, Segmented, cx } from "@/components/ui";
import { usePhoto } from "@/components/DestinationCard";
import { GameHeader, PHOTOGENIC, shuffle, useGames } from "./shared";

type Metric = "cost" | "flight";

/** Higher or lower: guess which honeymoon costs more (or flies longer). Teaches the price of places without a single table. */
export function HiLo({ onBack }: { onBack: () => void }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { mine, theirs, save, me, partner } = useGames();
  const [metric, setMetric] = useState<Metric>("cost");
  const [deck, setDeck] = useState<string[] | null>(null);
  const [i, setI] = useState(0);
  const [streak, setStreak] = useState(0);
  const [result, setResult] = useState<"right" | "wrong" | null>(null);
  const [fire, setFire] = useState(0);

  const value = (d: Destination) => (metric === "cost" ? Math.round(estimateTotal(d, s.trip.nights, s.trip.level) / 100) * 100 : d.flightHours);
  const show = (d: Destination) => (metric === "cost" ? fmtMoney(value(d), lang) : hoursLabel(d.flightHours));

  const start = () => {
    // drop near-ties so every guess is fair
    const list = shuffle(PHOTOGENIC);
    const out: string[] = [];
    for (const d of list) {
      const prev = out.length ? BY_ID[out[out.length - 1]] : null;
      if (!prev || Math.abs(value(d) - value(prev)) / Math.max(value(prev), 1) > 0.08) out.push(d.id);
      if (out.length >= 60) break;
    }
    setDeck(out);
    setI(0);
    setStreak(0);
    setResult(null);
  };

  if (!me) return null;
  const best = mine.hilo?.best ?? 0;
  const theirBest = theirs?.hilo?.best ?? null;

  if (!deck) {
    return (
      <div className="mx-auto max-w-[720px]">
        <GameHeader onBack={onBack} title={tr("Higher or lower", "Plus ou moins")} sub={tr("Is the next honeymoon pricier or cheaper? Keep the streak alive.", "La prochaine lune de miel coûte-t-elle plus ou moins cher ? Gardez la série.")} />
        <div className="card p-6 text-center md:p-10">
          <p className="text-[52px]">⚖️</p>
          <div className="mt-4 flex justify-center">
            <Segmented label={tr("What to guess", "Que deviner")} value={metric} onChange={setMetric} options={[{ value: "cost", label: tr("Trip cost", "Coût du voyage") }, { value: "flight", label: tr("Flight time", "Temps de vol") }]} />
          </div>
          <p className="mt-3 text-[15px] text-ink-3">
            {metric === "cost" ? tr(`Total for the two of you: ${s.trip.nights} nights, flights included, at your comfort level.`, `Total pour vous deux : ${s.trip.nights} nuits, vols compris, à votre niveau de confort.`) : tr("Door to door from Paris.", "Porte à porte depuis Paris.")}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-[15px]">
            {best > 0 && <span className="badge badge-sage num">{tr(`Your best streak: ${best}`, `Votre meilleure série : ${best}`)}</span>}
            {partner && theirBest != null && <span className="badge badge-clay num">{tr(`${partner.name}: ${theirBest}`, `${partner.name} : ${theirBest}`)}</span>}
          </div>
          <button className="btn btn-accent btn-lg mt-6" onClick={start}><Icon name="play" size={16} /> {tr("Start", "Commencer")}</button>
        </div>
      </div>
    );
  }

  const a = BY_ID[deck[i]];
  const b = BY_ID[deck[i + 1]];
  const over = result === "wrong" || !b;

  const guess = (dir: "higher" | "lower") => {
    if (result) return;
    const ok = dir === "higher" ? value(b) > value(a) : value(b) < value(a);
    setResult(ok ? "right" : "wrong");
    if (ok) {
      setStreak((n) => n + 1);
      setTimeout(() => {
        setResult(null);
        setI((n) => n + 1);
      }, 1100);
    } else {
      const final = streak;
      if (final > best) {
        save((g) => ({ hilo: { best: final, plays: (g.hilo?.plays ?? 0) + 1 } }), { en: `set a Higher or lower record: ${final}`, fr: `a battu son record à Plus ou moins : ${final}` });
        if (final >= 3) setFire(Date.now());
      } else save((g) => ({ hilo: { best: g.hilo?.best ?? 0, plays: (g.hilo?.plays ?? 0) + 1 } }));
    }
  };

  return (
    <div className="mx-auto max-w-[860px]">
      <GameHeader onBack={() => setDeck(null)} title={tr("Higher or lower", "Plus ou moins")} sub={metric === "cost" ? tr("Which honeymoon costs more?", "Quelle lune de miel coûte le plus ?") : tr("Which one is the longer trip?", "Laquelle est la plus loin ?")} right={<span className="badge badge-sage num mt-2 text-[15px]">🔥 <PopNumber value={streak} /></span>} />
      {b && (
        <div key={a.id} className="relative grid grid-cols-2 gap-3 md:gap-6" style={{ animation: "fade-up 280ms both" }}>
          <Card d={a} value={show(a)} />
          <Card d={b} value={result ? show(b) : null} tone={result}>
            {!result && (
              <div className="flex flex-col gap-2">
                <button className="btn bg-ivory text-ink hover:bg-white" onClick={() => guess("higher")}><Icon name="chevronDown" className="rotate-180" /> {metric === "cost" ? tr("Pricier", "Plus cher") : tr("Longer", "Plus long")}</button>
                <button className="btn bg-ivory text-ink hover:bg-white" onClick={() => guess("lower")}><Icon name="chevronDown" /> {metric === "cost" ? tr("Cheaper", "Moins cher") : tr("Shorter", "Plus court")}</button>
              </div>
            )}
          </Card>
        </div>
      )}
      {over && (
        <div className="card mt-5 p-6 text-center" style={{ animation: "fade-up 260ms both" }}>
          <p className="display num text-[34px]">{tr(`Streak: ${streak}`, `Série : ${streak}`)}</p>
          <p className="mt-1 text-[15.5px] text-ink-3">
            {streak > best ? tr("New personal record!", "Nouveau record perso !") : tr(`Your best is ${best}.`, `Votre record est ${best}.`)}
            {partner && theirBest != null && ` ${tr(`${partner.name}'s best is ${theirBest}.`, `Celui de ${partner.name} est ${theirBest}.`)}`}
          </p>
          <button className="btn btn-accent mt-4" onClick={start}><Icon name="undo" size={16} /> {tr("Try again", "Réessayer")}</button>
        </div>
      )}
      <Confetti fire={fire} />
    </div>
  );
}

function Card({ d, value, tone, children }: { d: Destination; value: string | null; tone?: "right" | "wrong" | null; children?: React.ReactNode }) {
  const { lang } = useT();
  const { data } = usePhoto(d);
  return (
    <div className={cx("relative aspect-[3/4] max-h-[60vh] w-full overflow-hidden md:aspect-[4/5] rounded-[var(--radius-xl)] bg-linen shadow-[var(--shadow-2)] transition-shadow", tone === "right" && "ring-4 ring-sage-400", tone === "wrong" && "ring-4 ring-clay-400")} style={tone === "wrong" ? { animation: "shake 400ms" } : undefined}>
      <Photo src={data?.src} alt={d.name} className="absolute inset-0 h-full w-full" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10" />
      <div className="absolute inset-0 flex flex-col justify-end gap-3 p-4 text-white md:p-5">
        <div>
          <p className="text-[13.5px] text-white/85">{flag(d.countryCode)} {countryName(d.countryCode, lang)}</p>
          <p className="display text-[22px] leading-tight md:text-[28px]">{dname(d, lang)}</p>
        </div>
        {value != null ? <p className="display num text-[30px] leading-none md:text-[38px]" style={{ animation: "pop 320ms both" }}>{value}</p> : children}
      </div>
    </div>
  );
}
