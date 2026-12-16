"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { useForYou, type Pick } from "@/lib/suggest";
import { estimateTotal, hoursLabel, monthRating, tagline, dname } from "@/lib/logic";
import { MONTHS, MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { countryName, flag } from "@/lib/countries";
import { monthClimate } from "@/lib/live";
import { usePhoto } from "@/components/DestinationCard";
import { ScoreWhy } from "@/components/Trust";
import { Icon } from "@/components/Icon";
import { Photo, Range, cx } from "@/components/ui";
import { VisaBadge, useCoupleVisa } from "@/components/Visa";

const PARIS = { lat: 48.8566, lon: 2.3522 };

/**
 * The top of Explore: an editorial front page with tools, before the full catalogue.
 * Each block is a different way in: by month, by distance, by theme, by money, head to head.
 */
export function Landing({ month }: { month: number }) {
  const { tr } = useT();
  const fy = useForYou();
  const m = month;
  const top = fy.picks.slice(0, 3);

  return (
    <div className="space-y-14 pb-6">
      <div>
        <h1 className="display text-[32px] leading-[1.05] md:text-[40px]">{tr("Collections", "Collections")}</h1>
        <p className="mt-2 text-[15.5px] text-ink-3">{tr("Hand-picked ways in when you don't know where to start.", "Des portes d'entrée quand vous ne savez pas par où commencer.")}</p>
      </div>

      {/* Magazine spread: top 3 for you */}
      {top.length === 3 && (
        <section>
          <SectionTitle kicker={tr("Picked for you two", "Choisis pour vous deux")} title={tr("This week's front page", "La une de la semaine")} />
          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr] md:grid-rows-2 md:h-[560px]">
            <Spread p={top[0]} big month={m} />
            <Spread p={top[1]} month={m} />
            <Spread p={top[2]} month={m} />
          </div>
        </section>
      )}

      <Collections month={m} />

      <section>
        <SectionTitle kicker={tr("Move the slider", "Bougez le curseur")} title={tr("What your budget buys", "Ce que votre budget permet")} />
        <BudgetBars picks={fy.picks.slice(0, 14)} />
      </section>
    </div>
  );
}

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-5">
      <p className="mb-1 text-[14.5px] font-semibold text-clay-600">{kicker}</p>
      <h2 className="display text-[28px] leading-tight md:text-[36px]">{title}</h2>
    </div>
  );
}

function Spread({ p, big, month }: { p: Pick; big?: boolean; month: number }) {
  const { lang, tr } = useT();
  const photo = usePhoto(p.d, { width: big ? 1280 : 960 });
  const c = monthClimate(p.d, month);
  return (
    <Link href={`/destinations/${p.d.id}`} className={cx("group relative block overflow-hidden rounded-[var(--radius-xl)]", big ? "h-[420px] md:row-span-2 md:h-auto" : "h-[260px] md:h-auto")}>
      <Photo src={photo.data?.src} alt={dname(p.d, lang)} className="absolute inset-0 h-full w-full transition-transform duration-[1200ms] group-hover:scale-[1.04]" priority={big} />
      <div className="pointer-events-none absolute inset-0 scrim-b" />
      <div className="absolute top-4 right-4" onClick={(e) => e.preventDefault()}>
        <ScoreWhy score={p.score} parts={p.parts} align="end" className="!bg-white/90 backdrop-blur" />
      </div>
      <div className="absolute right-0 bottom-0 left-0 p-5 text-white md:p-7">
        <p className="text-[14.5px] font-medium opacity-85">{flag(p.d.countryCode)} {countryName(p.d.countryCode, lang)}{c ? ` · ${Math.round(c.hi)}° ${tr("in", "en")} ${MONTHS[lang][month - 1]}` : ""}</p>
        <p className={cx("display leading-[1.02]", big ? "text-[40px] md:text-[54px]" : "text-[28px]")}>{dname(p.d, lang)}</p>
        {big && <p className="mt-2 max-w-md text-[16px] opacity-90">{tagline(p.d, lang)}</p>}
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
function Collections({ month }: { month: number }) {
  const { tr } = useT();
  const { s } = useStore();
  const visa = useCoupleVisa(ALL);
  const great = (d: Destination) => monthRating(d, month) !== "avoid";
  const cols: { id: string; title: string; note: string; list: Destination[]; style: "postcard" | "poster" | "strip" }[] = [
    { id: "near", title: tr("Direct, under 4 hours", "Direct, moins de 4 heures"), note: tr("Land before lunch", "Arrivés avant le déjeuner"), list: ALL.filter((d) => d.direct && d.flightHours <= 4 && great(d)), style: "postcard" },
    { id: "novisa", title: tr("No visa for either of you", "Aucun visa pour vous deux"), note: tr("Live from the passport dataset", "En direct du jeu de données passeports"), list: ALL.filter((d) => visa.get(d)?.level === "easy" && d.flightHours > 4 && great(d)), style: "poster" },
    { id: "lagoon", title: tr("Lagoons & overwater", "Lagons et pilotis"), note: tr("The postcard honeymoon", "La lune de miel carte postale"), list: ALL.filter((d) => (d.vibes.beach ?? 0) >= 5 && (d.vibes.romance ?? 0) >= 4 && !d.europe), style: "strip" },
    { id: "wild", title: tr("Wild animals, then a beach", "Faune sauvage, puis la plage"), note: tr("Game drives or reefs, then do nothing", "Safaris ou récifs, puis farniente"), list: ALL.filter((d) => (d.vibes.wildlife ?? 0) >= 4 && (d.vibes.beach ?? 0) >= 3 && !d.europe && d.region !== "Nordics"), style: "poster" },
    { id: "cheap", title: tr(`Well under ${fmtMoney(s.trip.budget, "en")}`, `Bien sous ${fmtMoney(s.trip.budget, "fr")}`), note: tr("Room left for upgrades", "De quoi se faire plaisir"), list: ALL.filter((d) => estimateTotal(d, s.trip.nights, s.trip.level) < s.trip.budget * 0.6 && great(d)), style: "postcard" },
  ];
  return (
    <>
      {cols.filter((c) => c.list.length >= 3).map((c) => (
        <section key={c.id}>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="mb-1 text-[14.5px] font-semibold text-clay-600">{c.note}</p>
              <h2 className="display text-[26px] leading-tight md:text-[32px]">{c.title}</h2>
            </div>
            <span className="num text-[14.5px] text-ink-3">{c.list.length}</span>
          </div>
          <div className="scroll-x -mx-4 flex snap-x gap-3 px-4 pb-2 md:mx-0 md:px-0">
            {c.list.slice(0, 12).map((d, i) => <Tile key={d.id} d={d} style={c.style} i={i} month={month} />)}
          </div>
        </section>
      ))}
    </>
  );
}

function Tile({ d, style, i, month }: { d: Destination; style: "postcard" | "poster" | "strip"; i: number; month: number }) {
  const { lang, tr } = useT();
  const { s } = useStore();
  const photo = usePhoto(d, { width: 500 });
  const c = monthClimate(d, month);
  if (style === "poster")
    return (
      <Link href={`/destinations/${d.id}`} className="group relative block h-[340px] w-[230px] shrink-0 snap-start overflow-hidden rounded-[var(--radius-lg)]">
        <Photo src={photo.data?.src} alt={dname(d, lang)} className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105" />
        <div className="pointer-events-none absolute inset-0 scrim-b" />
        <span className="num absolute top-3 left-3 text-[44px] leading-none font-semibold text-white/85 display">{String(i + 1).padStart(2, "0")}</span>
        <div className="absolute right-0 bottom-0 left-0 p-4 text-white">
          <p className="display text-[22px] leading-tight">{dname(d, lang)}</p>
          <p className="text-[14px] opacity-80">{hoursLabel(d.flightHours)} · ≈ {fmtMoney(Math.round(estimateTotal(d, s.trip.nights, s.trip.level) / 100) * 100, lang)}</p>
        </div>
      </Link>
    );
  if (style === "strip")
    return (
      <Link href={`/destinations/${d.id}`} className="group flex h-[150px] w-[380px] shrink-0 snap-start overflow-hidden rounded-[var(--radius-lg)] bg-white shadow-[var(--shadow-1)]">
        <Photo src={photo.data?.src} alt={dname(d, lang)} className="h-full w-[150px] shrink-0 transition-transform duration-700 group-hover:scale-105" />
        <div className="flex min-w-0 flex-col justify-between p-4">
          <div>
            <p className="text-[13.5px] text-ink-3">{flag(d.countryCode)} {countryName(d.countryCode, lang)}</p>
            <p className="display text-[20px] leading-tight">{dname(d, lang)}</p>
            <p className="mt-1 line-clamp-2 text-[14px] text-ink-2">{tagline(d, lang)}</p>
          </div>
          {c && <p className="num text-[14px] font-semibold text-sage-700">{Math.round(c.hi)}° · {Math.round(c.rain)} mm {tr("rain", "pluie")}</p>}
        </div>
      </Link>
    );
  return (
    <Link href={`/destinations/${d.id}`} className="group block w-[250px] shrink-0 snap-start rounded-[6px] bg-white p-2.5 pb-3 shadow-[var(--shadow-2)] transition-transform duration-300 hover:-rotate-1" style={{ transform: `rotate(${i % 2 ? 0.8 : -0.6}deg)` }}>
      <Photo src={photo.data?.src} alt={dname(d, lang)} className="aspect-[4/3] w-full rounded-[3px]" />
      <div className="flex items-end justify-between gap-2 px-1 pt-2.5">
        <p className="display text-[19px] leading-tight">{dname(d, lang)}</p>
        <span className="text-[22px] leading-none">{flag(d.countryCode)}</span>
      </div>
      <p className="px-1 text-[14px] text-ink-3">{hoursLabel(d.flightHours)}{c ? ` · ${Math.round(c.hi)}°` : ""}</p>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
function BudgetBars({ picks }: { picks: Pick[] }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const [budget, setBudget] = useState(s.trip.budget);
  const [nights, setNights] = useState(s.trip.nights);
  const rows = useMemo(() => picks.map((p) => ({ d: p.d, cost: estimateTotal(p.d, nights, s.trip.level) })).sort((a, b) => a.cost - b.cost), [picks, nights, s.trip.level]);
  const top = Math.max(budget * 1.4, ...rows.map((r) => r.cost));
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="space-y-6">
        <Range value={budget} onChange={setBudget} min={2000} max={20000} step={500} label={tr("Budget for two", "Budget à deux")} format={(v) => fmtMoney(v, lang)} />
        <Range value={nights} onChange={setNights} min={4} max={21} label={tr("Nights", "Nuits")} format={(v) => tr(`${v} nights`, `${v} nuits`)} />
        <p className="text-[14.5px] text-ink-3">{tr("Flights for two plus daily spend at your comfort level. Estimates, not quotes.", "Vols pour deux plus dépenses quotidiennes à votre niveau de confort. Des estimations, pas des devis.")}</p>
      </div>
      <div className="relative space-y-1.5">
        <div className="pointer-events-none absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-clay-500 transition-[left] duration-300" style={{ left: `calc(150px + (100% - 150px) * ${budget / top})` }}>
          <span className="absolute -top-6 -translate-x-1/2 rounded-full bg-clay-500 px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap text-white">{fmtMoney(budget, lang)}</span>
        </div>
        {rows.map((r) => {
          const over = r.cost > budget;
          return (
            <Link key={r.d.id} href={`/destinations/${r.d.id}`} className="group grid grid-cols-[150px_1fr] items-center gap-2 text-[14.5px]">
              <span className="truncate font-medium group-hover:underline">{flag(r.d.countryCode)} {dname(r.d, lang)}</span>
              <span className="relative h-6 rounded-[4px] bg-linen">
                <span className={cx("absolute inset-y-0 left-0 flex items-center justify-end rounded-[4px] pr-2 text-[13px] font-semibold transition-[width] duration-500", over ? "bg-sand text-ink-3" : "bg-sage-500 text-white")} style={{ width: `${(r.cost / top) * 100}%` }}>
                  {fmtMoney(Math.round(r.cost / 100) * 100, lang)}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
