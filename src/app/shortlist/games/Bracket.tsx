"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { dname, tagline } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { Icon } from "@/components/Icon";
import { Confetti, Photo, Segmented, cx } from "@/components/ui";
import { usePhoto } from "@/components/DestinationCard";
import { GameHeader, Progress, useGames, usePool } from "./shared";

/** Seed a bracket so the strongest picks meet as late as possible (1 v 8, 4 v 5 ...). */
function seed(ids: string[]) {
  const order = (n: number): number[] => (n === 1 ? [0] : order(n / 2).flatMap((i) => [i, n - 1 - i]));
  return order(ids.length).map((i) => ids[i]);
}

export function Bracket({ onBack }: { onBack: () => void }) {
  const { tr, lang } = useT();
  const { s, update, toast } = useStore();
  const { mine, theirs, save, me, partner } = useGames();
  const pool = usePool();
  const [size, setSize] = useState<8 | 16>(8);
  const [round, setRound] = useState<string[] | null>(null);
  const [winners, setWinners] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [champion, setChampion] = useState<string | null>(null);
  const [fire, setFire] = useState(0);

  const all = [...pool.matches, ...pool.hearts, ...pool.picks].map((d) => d.id);
  const fromHearts = Math.min(size, pool.matches.length + pool.hearts.length);

  const start = () => {
    setRound(seed(all.slice(0, size)));
    setWinners([]);
    setChampion(null);
  };

  const pick = (id: string) => {
    if (!round || chosen) return;
    setChosen(id);
    setTimeout(() => {
      setChosen(null);
      const w = [...winners, id];
      if (w.length < round.length / 2) return setWinners(w);
      if (w.length === 1) {
        const loser = round.find((x) => x !== id)!;
        setChampion(id);
        setRound(null);
        setWinners([]);
        setFire(Date.now());
        save(() => ({ bracket: { champion: id, final: [id, loser], size: round.length, at: new Date().toISOString() } }), { en: `crowned ${BY_ID[id].name} in the dream bracket`, fr: `a couronné ${dname(BY_ID[id], "fr")} dans le tournoi` });
        return;
      }
      setRound(w);
      setWinners([]);
    }, 420);
  };

  const pair = round ? [round[winners.length * 2], round[winners.length * 2 + 1]] : null;

  useEffect(() => {
    if (!pair) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") pick(pair[0]);
      if (e.key === "ArrowRight") pick(pair[1]);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  if (!me) return null;

  const roundName = (n: number) => (n === 2 ? tr("The final", "La finale") : n === 4 ? tr("Semi-finals", "Demi-finales") : n === 8 ? tr("Quarter-finals", "Quarts de finale") : tr("Round of 16", "Huitièmes de finale"));

  if (pair && round) {
    const matchNo = winners.length + 1;
    const total = round.length / 2;
    return (
      <div className="mx-auto max-w-[860px]">
        <GameHeader onBack={() => setRound(null)} title={roundName(round.length)} sub={tr(`Match ${matchNo} of ${total}. Tap the one you'd rather wake up in.`, `Match ${matchNo} sur ${total}. Touchez celle où vous préférez vous réveiller.`)} />
        <div className="mb-5"><Progress value={matchNo - 1} max={total} /></div>
        <div key={pair.join()} className="relative grid grid-cols-2 gap-3 md:gap-6" style={{ animation: "fade-up 300ms both" }}>
          {pair.map((id) => <Contender key={id} d={BY_ID[id]} onPick={() => pick(id)} state={chosen ? (chosen === id ? "win" : "lose") : null} />)}
          <span className="display pointer-events-none absolute top-1/2 left-1/2 z-10 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink text-[20px] text-ivory italic shadow-[var(--shadow-3)]">vs</span>
        </div>
        <p className="mt-4 hidden text-center text-[14px] text-ink-3 md:block">{tr("← and → work too", "← et → marchent aussi")}</p>
      </div>
    );
  }

  const last = champion ?? mine.bracket?.champion ?? null;
  const theirChamp = theirs?.bracket?.champion ?? null;
  const same = !!last && last === theirChamp;
  const lastD = last ? BY_ID[last] : null;
  const hearted = !!lastD && (s.hearts[lastD.id] ?? []).includes(me.id);
  const shortlisted = !!lastD && s.shortlist.includes(lastD.id);

  return (
    <div className="mx-auto max-w-[860px]">
      <GameHeader onBack={onBack} title={tr("Dream bracket", "Le tournoi des rêves")} sub={tr("Head to head until one place is left standing. Play on your own, then compare winners.", "Face à face jusqu'à ce qu'il n'en reste qu'une. Jouez chacun de votre côté, puis comparez vos gagnantes.")} />
      {lastD && (
        <div className="bg-grain-sage mb-6 overflow-hidden rounded-[var(--radius-xl)] text-ivory md:grid md:grid-cols-[1fr_1.1fr]">
          <ChampionPhoto d={lastD} />
          <div className="p-6 md:p-8">
            <p className="eyebrow text-ivory/75">{champion ? tr("Your champion", "Votre championne") : tr("Your last champion", "Votre dernière championne")} 🏆</p>
            <h3 className="display mt-1 text-[38px] leading-tight">{flag(lastD.countryCode)} {dname(lastD, lang)}</h3>
            <p className="mt-2 text-[16px] text-ivory/85">{tagline(lastD, lang)}</p>
            {partner && (
              <p className="mt-4 rounded-[14px] bg-white/12 px-4 py-3 text-[15.5px]">
                {!theirChamp
                  ? tr(`${partner.name} hasn't played yet. Their winner stays secret until they do.`, `${partner.name} n'a pas encore joué. Sa gagnante reste secrète jusque-là.`)
                  : same
                    ? tr(`🎉 Same winner as ${partner.name}! That's a sign.`, `🎉 Même gagnante que ${partner.name} ! C'est un signe.`)
                    : tr(`${partner.name} crowned ${dname(BY_ID[theirChamp], lang)}.`, `${partner.name} a couronné ${dname(BY_ID[theirChamp], lang)}.`)}
              </p>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={`/destinations/${lastD.id}`} className="btn bg-ivory text-ink hover:bg-white">{tr("Open the guide", "Ouvrir le guide")}</Link>
              {!shortlisted && (
                <button
                  className="btn text-ivory hover:bg-white/10"
                  onClick={() => {
                    update((p) => ({ ...p, shortlist: [...p.shortlist, lastD.id], hearts: { ...p.hearts, [lastD.id]: [...new Set([...(p.hearts[lastD.id] ?? []), me.id])] } }), { en: `shortlisted ${lastD.name}`, fr: `a sélectionné ${dname(lastD, "fr")}` });
                    toast({ text: tr("Added to the shortlist", "Ajoutée à la sélection"), tone: "success" });
                  }}
                >
                  <Icon name="plus" size={17} /> {hearted ? tr("Shortlist it", "La sélectionner") : tr("Heart and shortlist", "Cœur et sélection")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="card p-6">
        <p className="font-semibold">{last ? tr("Play another bracket", "Rejouer un tournoi") : tr("Start a bracket", "Lancer un tournoi")}</p>
        <p className="mt-1 text-[15px] text-ink-3">
          {fromHearts > 0
            ? tr(`Starts with your ${fromHearts} favourite${fromHearts > 1 ? "s" : ""} (matches first), topped up with places picked for you.`, `Commence par vos ${fromHearts} favorite${fromHearts > 1 ? "s" : ""} (les matchs d'abord), complétées par des destinations choisies pour vous.`)
            : tr("Filled with the places that fit your dates and budget best. Swipe first to use your own hearts.", "Rempli avec les destinations qui collent le mieux à vos dates et budget. Swipez d'abord pour utiliser vos cœurs.")}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Segmented label="Size" value={String(size) as "8" | "16"} onChange={(v) => setSize(Number(v) as 8 | 16)} options={[{ value: "8", label: tr("8 places", "8 destinations") }, { value: "16", label: tr("16 places", "16 destinations") }]} />
          <button className="btn btn-accent" onClick={start} disabled={all.length < size}>
            <Icon name="play" size={16} /> {tr("Let the games begin", "Que le tournoi commence")}
          </button>
        </div>
      </div>
      <Confetti fire={fire} />
    </div>
  );
}

function Contender({ d, onPick, state }: { d: Destination; onPick: () => void; state: "win" | "lose" | null }) {
  const { lang } = useT();
  const { data } = usePhoto(d);
  return (
    <button
      onClick={onPick}
      className={cx(
        "group relative aspect-[3/4] max-h-[60vh] w-full overflow-hidden md:aspect-[4/5] rounded-[var(--radius-xl)] bg-linen text-left shadow-[var(--shadow-2)] transition-[transform,opacity,box-shadow] duration-300 ease-[var(--ease-spring)] hover:-translate-y-1 hover:shadow-[var(--shadow-3)]",
        state === "win" && "scale-[1.04] ring-4 ring-clay-400",
        state === "lose" && "scale-95 opacity-40",
      )}
    >
      <Photo src={data?.src} alt={d.name} className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105" />
      <span className="absolute inset-0 scrim-b" />
      <span className="absolute inset-x-0 bottom-0 p-4 text-white md:p-5">
        <span className="block text-[13.5px] text-white/85">{flag(d.countryCode)} {countryName(d.countryCode, lang)}</span>
        <span className="display block text-[22px] leading-tight md:text-[28px]">{dname(d, lang)}</span>
        <span className="mt-1 hidden text-[14.5px] text-white/85 md:line-clamp-2">{tagline(d, lang)}</span>
      </span>
      {state === "win" && <span className="absolute top-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-clay-500 text-white" style={{ animation: "pop 300ms both" }}><Icon name="heart" size={20} fill="currentColor" /></span>}
    </button>
  );
}

function ChampionPhoto({ d }: { d: Destination }) {
  const { data } = usePhoto(d);
  return <Photo src={data?.src} alt={d.name} className="aspect-[16/10] w-full md:aspect-auto md:h-full" />;
}
