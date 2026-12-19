"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Destination } from "@/data/types";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { dname, hoursLabel, tagline } from "@/lib/logic";
import { flag } from "@/lib/countries";
import { Icon } from "@/components/Icon";
import { Confetti, Photo, Segmented } from "@/components/ui";
import { usePhoto } from "@/components/DestinationCard";
import { GameHeader, useGames, usePool } from "./shared";

const COLORS = ["#758a52", "#c2643c", "#b7862c", "#5d6e40", "#d67d55", "#94a672", "#a04f2f", "#cfa54f"];
const MAX = 10;
type Source = "matches" | "hearts" | "picks";

export function Wheel({ onBack }: { onBack: () => void }) {
  const { tr, lang } = useT();
  const { s, update, toast } = useStore();
  const { save, me } = useGames();
  const pool = usePool();
  const initial: Source = pool.matches.length >= 2 ? "matches" : pool.matches.length + pool.hearts.length >= 2 ? "hearts" : "picks";
  const [src, setSrc] = useState<Source>(initial);
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState<Destination | null>(null);
  const [fire, setFire] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const items = useMemo(() => {
    const list = src === "matches" ? pool.matches : src === "hearts" ? [...pool.matches, ...pool.hearts] : pool.picks;
    return list.slice(0, MAX);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, pool.matches.length, pool.hearts.length]);
  const seg = 360 / Math.max(items.length, 1);

  const spin = () => {
    if (spinning || items.length < 2) return;
    setLanded(null);
    setSpinning(true);
    const target = rot + 360 * 6 + Math.random() * 360;
    setRot(target);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const at = (360 - (target % 360)) % 360;
      const d = items[Math.floor(at / seg) % items.length];
      setSpinning(false);
      setLanded(d);
      setFire(Date.now());
      save(() => ({ spin: { destId: d.id, at: new Date().toISOString() } }), { en: `spun the wheel and landed on ${d.name}`, fr: `a fait tourner la roue : ${dname(d, "fr")}` });
    }, 5200);
  };

  if (!me) return null;
  const R = 160;
  const sources: { value: Source; label: string; n: number }[] = [
    { value: "matches", label: tr("Our matches", "Nos matchs"), n: pool.matches.length },
    { value: "hearts", label: tr("All our hearts", "Tous nos cœurs"), n: pool.matches.length + pool.hearts.length },
    { value: "picks", label: tr("Picked for us", "Choisies pour nous"), n: pool.picks.length },
  ];

  return (
    <div className="mx-auto max-w-[960px]">
      <GameHeader onBack={onBack} title={tr("Spin the wheel", "La roue du destin")} sub={tr("Can't decide? Let fate pick a place, then see if you're both secretly relieved or disappointed.", "Impossible de choisir ? Laissez le destin décider, et voyez si vous êtes secrètement soulagés ou déçus.")} />
      <div className="scroll-x -mx-4 mb-6 px-4 md:mx-0 md:px-0">
        <Segmented label={tr("What's on the wheel", "Sur la roue")} value={src} onChange={(v) => { if (!spinning) { setSrc(v); setLanded(null); } }} options={sources.map((o) => ({ value: o.value, label: `${o.label} · ${Math.min(o.n, MAX)}` }))} />
      </div>
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,440px)_1fr]">
        <div className="relative mx-auto w-full max-w-[420px]">
          {items.length < 2 ? (
            <div className="card grid aspect-square place-items-center p-8 text-center text-ink-3">
              {tr("Not enough places here yet. Swipe a bit more, or spin on the places picked for you.", "Pas encore assez de destinations ici. Swipez encore un peu, ou tournez sur celles choisies pour vous.")}
            </div>
          ) : (
            <>
              <svg viewBox={`-${R + 8} -${R + 8} ${2 * R + 16} ${2 * R + 16}`} className="w-full drop-shadow-[0_18px_30px_rgb(30_34_25/0.25)]">
                <circle r={R + 6} fill="#fffdf8" />
                <g style={{ transform: `rotate(${rot}deg)`, transition: spinning ? "transform 5s cubic-bezier(0.12, 0.7, 0.08, 1)" : "none" }}>
                  {items.map((d, i) => {
                    const a0 = ((i * seg - 90) * Math.PI) / 180;
                    const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
                    const large = seg > 180 ? 1 : 0;
                    const mid = i * seg + seg / 2;
                    const name = dname(d, lang);
                    return (
                      <g key={d.id}>
                        <path d={`M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 ${large} 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`} fill={COLORS[i % COLORS.length]} stroke="#fffdf8" strokeWidth={2} />
                        <text transform={mid > 180 ? `rotate(${mid + 90}) translate(${-(R - 14)} 0)` : `rotate(${mid - 90}) translate(${R - 14} 0)`} textAnchor={mid > 180 ? "start" : "end"} dominantBaseline="middle" fill="#fffdf8" fontSize={items.length > 7 ? 12.5 : 14.5} fontWeight={600} style={{ fontFamily: "var(--font-sans)" }}>
                          {name.length > 16 ? name.slice(0, 15) + "…" : name}
                        </text>
                      </g>
                    );
                  })}
                </g>
                <circle r={26} fill="#fffdf8" stroke="#e8e1d2" strokeWidth={2} />
                <text textAnchor="middle" dominantBaseline="central" fontSize={22}>💍</text>
                <path d={`M-13 ${-R - 10} L13 ${-R - 10} L0 ${-R + 16} Z`} fill="#1e2219" stroke="#fffdf8" strokeWidth={2} />
              </svg>
              <div className="mt-5 flex justify-center">
                <button className="btn btn-accent btn-lg" onClick={spin} disabled={spinning}>
                  <Icon name="sparkle" /> {spinning ? tr("Spinning…", "Ça tourne…") : landed ? tr("Spin again", "Encore un tour") : tr("Spin!", "Tourner !")}
                </button>
              </div>
            </>
          )}
        </div>
        <div>
          {landed ? (
            <Landed d={landed} onShortlist={() => {
              update((p) => ({ ...p, shortlist: p.shortlist.includes(landed.id) ? p.shortlist : [...p.shortlist, landed.id], hearts: { ...p.hearts, [landed.id]: [...new Set([...(p.hearts[landed.id] ?? []), me.id])] } }), { en: `shortlisted ${landed.name}`, fr: `a sélectionné ${dname(landed, "fr")}` });
              toast({ text: tr("Added to the shortlist", "Ajoutée à la sélection"), tone: "success" });
            }} shortlisted={s.shortlist.includes(landed.id)} />
          ) : (
            <div className="card p-6">
              <p className="font-semibold">{tr("The gut-check trick", "L'astuce du ressenti")}</p>
              <p className="mt-2 text-[15.5px] text-ink-2">{tr("When the wheel stops, notice your first feeling. A little \"yes!\" means it's a keeper. A little \"oh no\" tells you just as much.", "Quand la roue s'arrête, notez votre première réaction. Un petit « oui ! » veut dire qu'on la garde. Un petit « oh non » en dit tout autant.")}</p>
            </div>
          )}
        </div>
      </div>
      <Confetti fire={fire} />
    </div>
  );
}

function Landed({ d, onShortlist, shortlisted }: { d: Destination; onShortlist: () => void; shortlisted: boolean }) {
  const { tr, lang } = useT();
  const { data } = usePhoto(d);
  return (
    <div className="card overflow-hidden" style={{ animation: "modal-in 360ms both" }}>
      <Photo src={data?.src} alt={d.name} className="aspect-[16/10] w-full" />
      <div className="p-5">
        <p className="eyebrow">{tr("Fate has spoken", "Le destin a parlé")}</p>
        <h3 className="display mt-1 text-[32px] leading-tight">{flag(d.countryCode)} {dname(d, lang)}</h3>
        <p className="mt-1 text-[15.5px] text-ink-3">{tagline(d, lang)} · {hoursLabel(d.flightHours)}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/destinations/${d.id}`} className="btn btn-primary">{tr("Open the guide", "Ouvrir le guide")}</Link>
          {!shortlisted && <button className="btn btn-secondary" onClick={onShortlist}><Icon name="plus" size={16} /> {tr("Shortlist it", "La sélectionner")}</button>}
        </div>
      </div>
    </div>
  );
}
