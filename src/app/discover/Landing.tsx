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
export function Landing({ month, setMonth }: { month: number | null; setMonth: (m: number | null) => void }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const fy = useForYou();
  const m = month ?? (s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7);
  const good = ALL.filter((d) => monthRating(d, m) === "great");
  const top = fy.picks.slice(0, 3);

  return (
    <div className="space-y-14 pb-6">
      {/* 1. Month dial */}
      <section>
        <h1 className="display text-[40px] leading-[1.02] md:text-[64px]">
          {tr("Where is it ", "Où fait-il ")}
          <span className="text-clay-600">{tr("perfect", "parfait")}</span>
          <br className="hidden md:block" />
          {tr(" in ", " en ")}
          <span className="italic">{MONTHS_LONG[lang][m - 1]}</span>?
        </h1>
        <div className="mt-6 grid grid-cols-6 gap-1.5 md:grid-cols-12" role="radiogroup" aria-label={tr("Month", "Mois")}>
          {MONTHS[lang].map((name, i) => {
            const n = ALL.filter((d) => monthRating(d, i + 1) === "great").length;
            const on = m === i + 1;
            return (
              <button
                key={name}
                role="radio"
                aria-checked={on}
                onClick={() => setMonth(i + 1)}
                className={cx("group relative flex h-24 flex-col justify-end overflow-hidden rounded-[var(--radius-md)] p-2 text-left transition-colors", on ? "bg-ink text-ivory" : "bg-white shadow-[var(--shadow-1)] hover:bg-sand/50")}
              >
                <span className={cx("absolute inset-x-0 bottom-0 transition-all duration-500", on ? "bg-clay-500/80" : "bg-sage-200/70")} style={{ height: `${Math.round((n / ALL.length) * 100)}%` }} />
                <span className="relative num text-[18px] leading-none font-semibold">{n}</span>
                <span className="relative text-[12px] capitalize opacity-80">{name}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[13.5px] text-ink-3">
          {tr(`${good.length} places are at their best in ${MONTHS_LONG.en[m - 1]}. Bars show how many, from 25 years of NASA climate data checked against guidebooks.`, `${good.length} lieux sont au mieux en ${MONTHS_LONG.fr[m - 1]}. Les barres montrent combien, d'après 25 ans de climat NASA croisés avec les guides.`)}
        </p>
      </section>

      {/* 2. Magazine spread: top 3 for you */}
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

      {/* 3. Distance rings */}
      <section>
        <SectionTitle kicker={tr("How far is it really?", "C'est loin comment ?")} title={tr("Everything, by flying time from Paris", "Tout, par temps de vol depuis Paris")} />
        <Rings month={m} />
      </section>

      {/* 4. Collections */}
      <Collections month={m} />

      {/* 5. What the budget buys */}
      <section>
        <SectionTitle kicker={tr("Move the slider", "Bougez le curseur")} title={tr("What your budget buys", "Ce que votre budget permet")} />
        <BudgetBars picks={fy.picks.slice(0, 14)} />
      </section>

      {/* 6. Head to head */}
      <section>
        <SectionTitle kicker={tr("Can't decide?", "Indécis ?")} title={tr("Head to head", "Face à face")} />
        <HeadToHead a0={top[0]?.d.id ?? ALL[0].id} b0={top[1]?.d.id ?? ALL[1].id} month={m} />
      </section>
    </div>
  );
}

function SectionTitle({ kicker, title }: { kicker: string; title: string }) {
  return (
    <div className="mb-5">
      <p className="mb-1 text-[13px] font-semibold text-clay-600">{kicker}</p>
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
        <p className="text-[13px] font-medium opacity-85">{flag(p.d.countryCode)} {countryName(p.d.countryCode, lang)}{c ? ` · ${Math.round(c.hi)}° ${tr("in", "en")} ${MONTHS[lang][month - 1]}` : ""}</p>
        <p className={cx("display leading-[1.02]", big ? "text-[40px] md:text-[54px]" : "text-[28px]")}>{dname(p.d, lang)}</p>
        {big && <p className="mt-2 max-w-md text-[15px] opacity-90">{tagline(p.d, lang)}</p>}
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
function bearing(d: Destination) {
  const toR = (x: number) => (x * Math.PI) / 180;
  const y = Math.sin(toR(d.lon - PARIS.lon)) * Math.cos(toR(d.lat));
  const x = Math.cos(toR(PARIS.lat)) * Math.sin(toR(d.lat)) - Math.sin(toR(PARIS.lat)) * Math.cos(toR(d.lat)) * Math.cos(toR(d.lon - PARIS.lon));
  return Math.atan2(y, x);
}

function Rings({ month }: { month: number }) {
  const { tr, lang } = useT();
  const router = useRouter();
  const [hover, setHover] = useState<string | null>(null);
  const [max, setMax] = useState(26);
  const RINGS = [3, 6, 12, 18, 26];
  const S = 560, C = S / 2, R = C - 30;
  const rad = (h: number) => (Math.sqrt(Math.min(h, 26) / 26) * R);
  const pts = ALL.map((d) => {
    const a = bearing(d) - Math.PI / 2;
    const r = rad(d.flightHours);
    return { d, x: C + Math.cos(a) * r, y: C + Math.sin(a) * r, rating: monthRating(d, month) };
  });
  const h = hover ? BY_ID[hover] : null;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr] lg:items-center">
      <div className="relative">
        <svg viewBox={`0 0 ${S} ${S}`} className="w-full" role="img" aria-label={tr("Destinations by flight time", "Destinations par temps de vol")}>
          <defs>
            <radialGradient id="rg" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--color-sage-100)" />
              <stop offset="100%" stopColor="var(--color-ivory)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx={C} cy={C} r={R} fill="url(#rg)" />
          {RINGS.map((h) => (
            <g key={h}>
              <circle cx={C} cy={C} r={rad(h)} fill="none" stroke="var(--color-sand)" strokeDasharray="3 5" />
              <text x={C + 4} y={C - rad(h) + 13} className="fill-ink-3 text-[11px] font-semibold">{h === 26 ? "24h+" : `${h}h`}</text>
            </g>
          ))}
          {[tr("N", "N"), tr("E", "E"), tr("S", "S"), tr("W", "O")].map((l, i) => {
            const a = (i * Math.PI) / 2 - Math.PI / 2;
            return <text key={l} x={C + Math.cos(a) * (R + 16)} y={C + Math.sin(a) * (R + 16)} textAnchor="middle" dominantBaseline="middle" className="fill-ink-3 text-[11px] font-semibold">{l}</text>;
          })}
          <circle cx={C} cy={C} r={7} fill="var(--color-ink)" />
          <text x={C} y={C + 20} textAnchor="middle" className="fill-ink text-[11px] font-semibold">Paris</text>
          {pts.map((p) => {
            const dim = p.d.flightHours > max;
            const on = hover === p.d.id;
            return (
              <circle
                key={p.d.id}
                cx={p.x}
                cy={p.y}
                r={on ? 9 : 6}
                fill={p.rating === "great" ? "var(--color-clay-500)" : p.rating === "fine" ? "var(--color-sage-500)" : "var(--color-ink-3)"}
                fillOpacity={dim ? 0.12 : 0.9}
                stroke="white"
                strokeWidth={on ? 3 : 1.5}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setHover(p.d.id)}
                onFocus={() => setHover(p.d.id)}
                onClick={() => router.push(`/destinations/${p.d.id}`)}
                tabIndex={0}
                role="link"
                aria-label={dname(p.d, lang)}
              />
            );
          })}
        </svg>
      </div>
      <div>
        {h ? (
          <div key={h.id} className="card p-5" style={{ animation: "fade-up 240ms both" }}>
            <p className="text-[13px] text-ink-3">{flag(h.countryCode)} {countryName(h.countryCode, lang)}</p>
            <p className="display mt-1 text-[30px] leading-tight">{dname(h, lang)}</p>
            <p className="mt-1 text-[14px] text-ink-2">{tagline(h, lang)}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
              <span className="badge badge-plain">{hoursLabel(h.flightHours)}{h.direct ? tr(" · direct", " · direct") : ""}</span>
              <span className={cx("badge", monthRating(h, month) === "great" ? "badge-clay" : "badge-plain")}>{monthRating(h, month) === "great" ? tr(`Great in ${MONTHS.en[month - 1]}`, `Idéal en ${MONTHS.fr[month - 1]}`) : monthRating(h, month) === "fine" ? tr("OK that month", "Correct ce mois-là") : tr("Off-season", "Hors saison")}</span>
            </div>
            <Link href={`/destinations/${h.id}`} className="btn btn-primary btn-sm mt-4">{tr("Open the guide", "Ouvrir le guide")}</Link>
          </div>
        ) : (
          <p className="text-[15px] text-ink-2">{tr("Each dot is a destination, placed by direction and door-to-door travel time from Paris. Hover or tap one.", "Chaque point est une destination, placée selon la direction et le temps de trajet porte à porte depuis Paris. Survolez ou touchez-en un.")}</p>
        )}
        <div className="mt-6 max-w-sm">
          <Range value={max} onChange={setMax} min={2} max={26} label={tr("Fade what's further than", "Estomper au-delà de")} format={(v) => (v >= 26 ? tr("Show all", "Tout montrer") : hoursLabel(v))} />
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-[12.5px] text-ink-3">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-clay-500" /> {tr("Ideal that month", "Idéal ce mois-là")}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-sage-500" /> {tr("Fine", "Correct")}</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-ink-3" /> {tr("Off-season", "Hors saison")}</span>
        </div>
      </div>
    </div>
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
    { id: "wild", title: tr("Safari, then a beach", "Safari, puis la plage"), note: tr("Big animals, then do nothing", "Grands animaux, puis farniente"), list: ALL.filter((d) => (d.vibes.wildlife ?? 0) >= 4), style: "poster" },
    { id: "cheap", title: tr(`Well under ${fmtMoney(s.trip.budget, "en")}`, `Bien sous ${fmtMoney(s.trip.budget, "fr")}`), note: tr("Room left for upgrades", "De quoi se faire plaisir"), list: ALL.filter((d) => estimateTotal(d, s.trip.nights, s.trip.level) < s.trip.budget * 0.6 && great(d)), style: "postcard" },
  ];
  return (
    <>
      {cols.filter((c) => c.list.length >= 3).map((c) => (
        <section key={c.id}>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="mb-1 text-[13px] font-semibold text-clay-600">{c.note}</p>
              <h2 className="display text-[26px] leading-tight md:text-[32px]">{c.title}</h2>
            </div>
            <span className="num text-[13px] text-ink-3">{c.list.length}</span>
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
          <p className="text-[12.5px] opacity-80">{hoursLabel(d.flightHours)} · ≈ {fmtMoney(Math.round(estimateTotal(d, s.trip.nights, s.trip.level) / 100) * 100, lang)}</p>
        </div>
      </Link>
    );
  if (style === "strip")
    return (
      <Link href={`/destinations/${d.id}`} className="group flex h-[150px] w-[380px] shrink-0 snap-start overflow-hidden rounded-[var(--radius-lg)] bg-white shadow-[var(--shadow-1)]">
        <Photo src={photo.data?.src} alt={dname(d, lang)} className="h-full w-[150px] shrink-0 transition-transform duration-700 group-hover:scale-105" />
        <div className="flex min-w-0 flex-col justify-between p-4">
          <div>
            <p className="text-[12px] text-ink-3">{flag(d.countryCode)} {countryName(d.countryCode, lang)}</p>
            <p className="display text-[20px] leading-tight">{dname(d, lang)}</p>
            <p className="mt-1 line-clamp-2 text-[12.5px] text-ink-2">{tagline(d, lang)}</p>
          </div>
          {c && <p className="num text-[12.5px] font-semibold text-sage-700">{Math.round(c.hi)}° · {Math.round(c.rain)} mm {tr("rain", "pluie")}</p>}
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
      <p className="px-1 text-[12.5px] text-ink-3">{hoursLabel(d.flightHours)}{c ? ` · ${Math.round(c.hi)}°` : ""}</p>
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
        <p className="text-[13px] text-ink-3">{tr("Flights for two plus daily spend at your comfort level. Estimates, not quotes.", "Vols pour deux plus dépenses quotidiennes à votre niveau de confort. Des estimations, pas des devis.")}</p>
      </div>
      <div className="relative space-y-1.5">
        <div className="pointer-events-none absolute top-0 bottom-0 z-10 border-l-2 border-dashed border-clay-500 transition-[left] duration-300" style={{ left: `calc(150px + (100% - 150px) * ${budget / top})` }}>
          <span className="absolute -top-6 -translate-x-1/2 rounded-full bg-clay-500 px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap text-white">{fmtMoney(budget, lang)}</span>
        </div>
        {rows.map((r) => {
          const over = r.cost > budget;
          return (
            <Link key={r.d.id} href={`/destinations/${r.d.id}`} className="group grid grid-cols-[150px_1fr] items-center gap-2 text-[13px]">
              <span className="truncate font-medium group-hover:underline">{flag(r.d.countryCode)} {dname(r.d, lang)}</span>
              <span className="relative h-6 rounded-[4px] bg-linen">
                <span className={cx("absolute inset-y-0 left-0 flex items-center justify-end rounded-[4px] pr-2 text-[11.5px] font-semibold transition-[width] duration-500", over ? "bg-sand text-ink-3" : "bg-sage-500 text-white")} style={{ width: `${(r.cost / top) * 100}%` }}>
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
function HeadToHead({ a0, b0, month }: { a0: string; b0: string; month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const [a, setA] = useState(a0);
  const [b, setB] = useState(b0);
  const fy = useForYou();
  const da = BY_ID[a], db = BY_ID[b];
  const visa = useCoupleVisa([da, db]);
  const sorted = useMemo(() => [...ALL].sort((x, y) => dname(x, lang).localeCompare(dname(y, lang), lang)), [lang]);
  const score = (d: Destination) => fy.picks.find((p) => p.d.id === d.id)?.score ?? 0;
  const ca = monthClimate(da, month), cb = monthClimate(db, month);
  const rows: { label: string; va: number; vb: number; fmt: (v: number) => string; better: "low" | "high" }[] = [
    { label: tr("Fit for you", "Pour vous"), va: score(da), vb: score(db), fmt: (v) => `${v}%`, better: "high" },
    { label: tr("Door to door", "Porte à porte"), va: da.flightHours, vb: db.flightHours, fmt: (v) => hoursLabel(v), better: "low" },
    { label: tr(`Total, ${s.trip.nights} nights`, `Total, ${s.trip.nights} nuits`), va: estimateTotal(da, s.trip.nights, s.trip.level), vb: estimateTotal(db, s.trip.nights, s.trip.level), fmt: (v) => fmtMoney(Math.round(v / 100) * 100, lang), better: "low" },
    { label: tr(`Daytime high in ${MONTHS.en[month - 1]}`, `Max en ${MONTHS.fr[month - 1]}`), va: ca?.hi ?? 0, vb: cb?.hi ?? 0, fmt: (v) => `${Math.round(v)}°`, better: "high" },
    { label: tr("Rain that month", "Pluie ce mois-là"), va: ca?.rain ?? 0, vb: cb?.rain ?? 0, fmt: (v) => `${Math.round(v)} mm`, better: "low" },
    { label: tr("Time difference", "Décalage"), va: Math.abs(da.timeDiff), vb: Math.abs(db.timeDiff), fmt: (v) => `${v} h`, better: "low" },
  ];
  const Pickr = ({ v, set }: { v: string; set: (x: string) => void }) => (
    <select className="field h-11 rounded-full text-[14px] font-semibold" value={v} onChange={(e) => set(e.target.value)}>
      {sorted.map((d) => <option key={d.id} value={d.id}>{dname(d, lang)}</option>)}
    </select>
  );
  const va = visa.get(da), vb = visa.get(db);
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 bg-linen p-4">
        <Pickr v={a} set={setA} />
        <span className="display text-[22px] text-ink-3">vs</span>
        <Pickr v={b} set={setB} />
      </div>
      <div className="divide-y divide-line">
        {rows.map((r) => {
          const max = Math.max(r.va, r.vb) || 1;
          const aWins = r.better === "low" ? r.va < r.vb : r.va > r.vb;
          const bWins = r.better === "low" ? r.vb < r.va : r.vb > r.va;
          return (
            <div key={r.label} className="grid grid-cols-[1fr_120px_1fr] items-center gap-3 px-4 py-3 md:grid-cols-[1fr_180px_1fr]">
              <div className="flex items-center justify-end gap-2">
                <span className={cx("num text-[14px]", aWins ? "font-semibold text-sage-700" : "text-ink-2")}>{r.fmt(r.va)}</span>
                <span className="h-2.5 w-full max-w-[200px] overflow-hidden rounded-full bg-linen"><span className={cx("float-right block h-full rounded-full transition-[width] duration-500", aWins ? "bg-sage-500" : "bg-sand")} style={{ width: `${(r.va / max) * 100}%` }} /></span>
              </div>
              <p className="text-center text-[12.5px] font-semibold text-ink-3">{r.label}</p>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-full max-w-[200px] overflow-hidden rounded-full bg-linen"><span className={cx("block h-full rounded-full transition-[width] duration-500", bWins ? "bg-sage-500" : "bg-sand")} style={{ width: `${(r.vb / max) * 100}%` }} /></span>
                <span className={cx("num text-[14px]", bWins ? "font-semibold text-sage-700" : "text-ink-2")}>{r.fmt(r.vb)}</span>
              </div>
            </div>
          );
        })}
        <div className="grid grid-cols-[1fr_120px_1fr] items-center gap-3 px-4 py-3 md:grid-cols-[1fr_180px_1fr]">
          <div className="flex justify-end">{va && <VisaBadge level={va.level} lang={lang} />}</div>
          <p className="text-center text-[12.5px] font-semibold text-ink-3">{tr("Visas", "Visas")}</p>
          <div>{vb && <VisaBadge level={vb.level} lang={lang} />}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-line p-4">
        <Link href={`/destinations/${a}`} className="btn btn-secondary btn-sm justify-center">{tr("Open", "Ouvrir")} {dname(da, lang)}</Link>
        <Link href={`/destinations/${b}`} className="btn btn-secondary btn-sm justify-center">{tr("Open", "Ouvrir")} {dname(db, lang)}</Link>
      </div>
    </div>
  );
}

export function BrowseHeader() {
  const { tr } = useT();
  return (
    <div className="mb-5 flex items-center gap-3 border-t border-line pt-10">
      <Icon name="grid" className="text-sage-600" />
      <h2 className="display text-[28px] leading-tight md:text-[34px]">{tr(`Browse all ${ALL.length}`, `Parcourir les ${ALL.length}`)}</h2>
    </div>
  );
}
