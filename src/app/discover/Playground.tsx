"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import type { Destination, Vibe } from "@/data/types";
import { dname, hoursLabel, monthRating, tagline } from "@/lib/logic";
import { MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { kmFromParis, monthClimate } from "@/lib/live";
import { Icon } from "@/components/Icon";
import { cx } from "@/components/ui";
import { Globe, type GlobePoint } from "@/components/Globe";
import { Thumb } from "./Sections";
import { sectionHref } from "./nav";
import { SourceTag } from "./SourceTag";

const LEVEL = { avoid: 0, fine: 1, great: 2 } as const;

/* ================================================================== globe hero */

/** Spin the world, scrub through the year: the whole catalogue as one living picture. */
export function SeasonGlobe({ month: initial }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const [month, setMonth] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  useEffect(() => setMonth(initial), [initial]);

  // play the seasons
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setMonth((m) => (m % 12) + 1), 1100);
    return () => clearInterval(t);
  }, [playing]);
  // the month they settle on goes in the address, so every other tool follows
  useEffect(() => {
    if (playing || month === initial) return;
    const t = setTimeout(() => {
      const p = new URLSearchParams(sp.toString());
      p.set("m", String(month));
      router.replace(`/discover?${p}`, { scroll: false });
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, playing]);

  const points: GlobePoint[] = useMemo(() => ALL.map((d) => ({ id: d.id, lat: d.lat, lon: d.lon, level: LEVEL[monthRating(d, month)], label: dname(d, lang) })), [month, lang]);
  const ideal = useMemo(
    () =>
      ALL.filter((d) => monthRating(d, month) === "great")
        .map((d) => ({ d, hi: monthClimate(d, month)?.hi ?? null }))
        .sort((a, b) => (s.shortlist.includes(b.d.id) ? 1 : 0) - (s.shortlist.includes(a.d.id) ? 1 : 0) || a.d.flightHours - b.d.flightHours),
    [month, s.shortlist],
  );
  const fine = points.filter((p) => p.level === 1).length;
  const active = hover?.id ?? focus;
  const hd = hover ? BY_ID[hover.id] : null;

  return (
    <section className="relative -mx-4 overflow-hidden bg-[radial-gradient(120%_90%_at_70%_40%,#f3f1ea_0%,#ece8de_55%,#e4dfd2_100%)] px-4 py-8 md:-mx-6 md:rounded-[28px] md:px-10 md:py-10">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="relative z-10 min-w-0">
          <p className="text-[13.5px] font-semibold tracking-[.12em] text-clay-600 uppercase">{tr("103 places · live seasons", "103 lieux · saisons en direct")}</p>
          <h1 className="display mt-2 text-[40px] leading-[1] md:text-[60px]">
            {tr("Spin the world.", "Faites tourner le monde.")}
            <br />
            <span className="text-clay-600 italic">{tr("Pick your month.", "Choisissez le mois.")}</span>
          </h1>
          <SourceTag k="climate" className="mt-2" />

          {/* the scrubber */}
          <div className="mt-7 rounded-[20px] bg-white/80 p-4 shadow-[var(--shadow-1)] backdrop-blur">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setPlaying(!playing)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink text-ivory transition-transform active:scale-95"
                aria-label={playing ? tr("Pause the seasons", "Mettre en pause") : tr("Play the seasons", "Lire les saisons")}
              >
                {playing ? <span className="flex gap-1"><i className="h-3.5 w-1 rounded bg-ivory" /><i className="h-3.5 w-1 rounded bg-ivory" /></span> : <span className="ml-0.5 h-0 w-0 border-y-[7px] border-l-[11px] border-y-transparent border-l-ivory" />}
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between">
                  <span className="display text-[26px] capitalize leading-none">{MONTHS_LONG[lang][month - 1]}</span>
                  <span className="num text-[14px] text-ink-3">
                    <b className="text-[#3f6b35]">{ideal.length}</b> {tr("ideal", "idéaux")} · <b className="text-[#b8862c]">{fine}</b> {tr("fine", "corrects")}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={month}
                  onChange={(e) => {
                    setPlaying(false);
                    setMonth(Number(e.target.value));
                  }}
                  className="mt-2 w-full accent-[var(--color-ink)]"
                  aria-label={tr("Month", "Mois")}
                />
                <div className="num flex justify-between text-[12.5px] text-ink-3">
                  {MONTHS_LONG[lang].map((m, i) => (
                    <button key={m} onClick={() => { setPlaying(false); setMonth(i + 1); }} className={cx("w-5 text-center uppercase", i + 1 === month && "font-bold text-ink")}>
                      {m.slice(0, 1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* the month's ideal places, hover to fly */}
          <p className="mt-6 mb-2 text-[14.5px] font-semibold">{tr("Ideal this month: your shortlist, then the closest", "Idéal ce mois-ci : votre sélection, puis les plus proches")}</p>
          <div className="scroll-x -mx-1 flex gap-2 px-1 pb-2">
            {ideal.slice(0, 14).map(({ d, hi }) => (
              <Link
                key={d.id}
                href={`/destinations/${d.id}`}
                onMouseEnter={() => setFocus(d.id)}
                onMouseLeave={() => setFocus(null)}
                onFocus={() => setFocus(d.id)}
                className={cx("w-[148px] shrink-0 overflow-hidden rounded-[14px] bg-white shadow-[var(--shadow-1)] transition-transform hover:-translate-y-1", focus === d.id && "ring-2 ring-clay-500")}
              >
                <Thumb d={d} className="h-20 w-full" />
                <span className="block p-2">
                  <span className="block truncate text-[14.5px] font-semibold">{dname(d, lang)}</span>
                  <span className="num block text-[13px] text-ink-3">
                    {hi != null ? `${Math.round(hi)}° · ` : ""}
                    {hoursLabel(d.flightHours)}
                  </span>
                </span>
              </Link>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-[13.5px] text-ink-3">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#3f6b35]" />{tr("Ideal", "Idéal")}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#d4a64a]" />{tr("Fine", "Correct")}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#a9a59a]" />{tr("Out of season", "Hors saison")}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-ink" />Paris</span>
          </div>
        </div>

        <div className="relative h-[420px] min-w-0 md:h-[560px]">
          <Globe
            points={points}
            active={active}
            onHover={(id, at) => setHover(id && at ? { id, ...at } : null)}
            onPick={(id) => router.push(`/destinations/${id}`)}
            className="h-full w-full"
          />
          {hd && hover && (
            <div className="pointer-events-none absolute z-20 w-[220px] overflow-hidden rounded-[14px] bg-white shadow-[var(--shadow-3)]" style={{ left: Math.min(hover.x + 16, 9999), top: Math.max(hover.y - 40, 0) }}>
              <Thumb d={hd} className="h-24 w-full" />
              <div className="p-3">
                <p className="text-[15.5px] font-semibold">{dname(hd, lang)}</p>
                <p className="num mt-0.5 text-[13.5px] text-ink-3">
                  {monthClimate(hd, month)?.hi != null ? `${Math.round(monthClimate(hd, month)!.hi)}° · ` : ""}
                  {kmFromParis(hd).toLocaleString(lang)} km · {hoursLabel(hd.flightHours)}
                </p>
              </div>
            </div>
          )}
          <p className="pointer-events-none absolute right-2 bottom-2 text-[13px] text-ink-3">{tr("Drag to spin · scroll to zoom", "Glissez pour tourner · molette pour zoomer")}</p>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== mixer */

function useFlip(keys: string[]) {
  const els = useRef(new Map<string, HTMLElement>());
  const prev = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    for (const [k, el] of els.current) {
      const a = prev.current.get(k), b = el.getBoundingClientRect();
      if (a && (Math.abs(a.top - b.top) > 1 || Math.abs(a.left - b.left) > 1)) {
        el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      } else if (!a) el.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 300 });
    }
    prev.current = new Map([...els.current].map(([k, el]) => [k, el.getBoundingClientRect()]));
  }, [keys.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return (k: string) => (el: HTMLElement | null) => {
    if (el) els.current.set(k, el);
    else els.current.delete(k);
  };
}

const v = (d: Destination, k: Vibe) => (d.vibes[k] ?? 0) / 5;


function MixSlider({ label, left, right, value, set, min, max, step, show }: { label: string; left: string; right: string; value: number; set: (n: number) => void; min: number; max: number; step: number; show: string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between">
        <span className="text-[14.5px] font-semibold">{label}</span>
        <span className="num text-[14.5px] font-semibold text-clay-600">{show}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--color-clay-600)]" />
      <span className="flex justify-between text-[13px] text-ink-3">
        <span>{left}</span>
        <span>{right}</span>
      </span>
    </label>
  )
}

/** Five sliders that reshape the ranking live: the podium reorders as you drag. */
export function TripMixer({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const [warm, setWarm] = useState(26);
  const [hours, setHours] = useState(12);
  const [budget, setBudget] = useState(s.trip.budget);
  const [chill, setChill] = useState(40); // 0 adventure … 100 do nothing
  const [wild, setWild] = useState(60); // 0 city … 100 nature
  const ranked = useMemo(() => {
    return ALL.map((d) => {
      const mc = monthClimate(d, month);
      const r = monthRating(d, month);
      const total = Math.round(s.trip.nights * d.dailyCost[s.trip.level] + d.flightCost[0] + d.flightCost[1]);
      const tempFit = mc ? Math.max(0, 1 - Math.abs(mc.hi - warm) / 10) : 0.5;
      const timeFit = d.flightHours <= hours ? 1 : Math.max(0, 1 - (d.flightHours - hours) / 6);
      const moneyFit = total <= budget ? 1 : Math.max(0, 1 - (total - budget) / (budget * 0.4));
      const pace = chill / 100;
      const paceFit = pace * Math.max(v(d, "beach"), v(d, "wellness"), v(d, "romance")) + (1 - pace) * Math.max(v(d, "adventure"), v(d, "culture"), v(d, "nightlife"));
      const w = wild / 100;
      const placeFit = w * Math.max(v(d, "nature"), v(d, "wildlife"), v(d, "mountain")) + (1 - w) * Math.max(v(d, "city"), v(d, "food"), v(d, "culture"));
      const season = r === "great" ? 1 : r === "fine" ? 0.75 : 0.25;
      const score = Math.round(100 * season * (0.24 * tempFit + 0.18 * timeFit + 0.22 * moneyFit + 0.18 * paceFit + 0.18 * placeFit));
      return { d, score, total, hi: mc ? Math.round(mc.hi) : null };
    }).sort((a, b) => b.score - a.score);
  }, [warm, hours, budget, chill, wild, month, s.trip.nights, s.trip.level]);
  const top = ranked.slice(0, 9);
  const ref = useFlip(top.map((x) => x.d.id));

  return (
    <section className="rounded-[28px] bg-ink p-5 text-ivory md:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13.5px] font-semibold tracking-[.12em] text-clay-300 uppercase">{tr("The trip mixer", "La table de mixage")}</p>
          <h2 className="display mt-1 text-[32px] leading-tight md:text-[42px]">{tr("Drag what matters.", "Réglez ce qui compte.")}</h2>
        </div>
        <div className="text-right"><p className="text-[14px] text-ivory/60">{tr(`For ${MONTHS_LONG.en[month - 1]}, ${s.trip.nights} nights for two`, `Pour ${MONTHS_LONG.fr[month - 1]}, ${s.trip.nights} nuits à deux`)}</p><SourceTag dark k={["climate", "prices", "visa"]} /></div>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-5 rounded-[20px] bg-white/[.06] p-5 [&_.text-ink-3]:text-ivory/55">
          <MixSlider label={tr("Warmth", "Chaleur")} left={tr("Cool", "Frais")} right={tr("Hot", "Chaud")} value={warm} set={setWarm} min={14} max={34} step={1} show={`${warm}°`} />
          <MixSlider label={tr("Longest flight", "Vol le plus long")} left="2 h" right="24 h" value={hours} set={setHours} min={2} max={24} step={1} show={`${hours} h`} />
          <MixSlider label={tr("Budget for two", "Budget à deux")} left="2 000 €" right="20 000 €" value={budget} set={setBudget} min={2000} max={20000} step={250} show={fmtMoney(budget, lang)} />
          <MixSlider label={tr("Pace", "Rythme")} left={tr("Adventure", "Aventure")} right={tr("Do nothing", "Farniente")} value={chill} set={setChill} min={0} max={100} step={1} show={chill > 60 ? tr("Slow", "Lent") : chill < 40 ? tr("Busy", "Actif") : tr("Mixed", "Mixte")} />
          <MixSlider label={tr("Setting", "Cadre")} left={tr("Cities", "Villes")} right={tr("Wild nature", "Nature sauvage")} value={wild} set={setWild} min={0} max={100} step={1} show={wild > 60 ? tr("Nature", "Nature") : wild < 40 ? tr("City", "Ville") : tr("Both", "Les deux")} />
        </div>
        <div>
          <div className="grid gap-3 md:grid-cols-3">
            {top.slice(0, 3).map((x, i) => (
              <Link key={x.d.id} ref={ref(x.d.id)} href={`/destinations/${x.d.id}`} className={cx("group relative overflow-hidden rounded-[20px] bg-white/10", i === 0 ? "md:row-span-1" : "")}>
                <Thumb d={x.d} className="h-48 w-full transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute top-3 left-3 grid h-9 w-9 place-items-center rounded-full bg-ivory text-[16px] font-bold text-ink">{i + 1}</span>
                <span className="absolute top-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[13.5px] font-bold">{x.score}</span>
                <span className="block p-4">
                  <span className="display block truncate text-[21px]">{dname(x.d, lang)}</span>
                  <span className="num mt-1 block text-[13.5px] text-ivory/65">
                    {x.hi != null ? `${x.hi}° · ` : ""}
                    {fmtMoney(x.total, lang)} · {hoursLabel(x.d.flightHours)}
                  </span>
                </span>
              </Link>
            ))}
          </div>
          <ol className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {top.slice(3).map((x, i) => (
              <li key={x.d.id} ref={ref(x.d.id)} className="min-w-0">
                <Link href={`/destinations/${x.d.id}`} className="flex items-center gap-3 rounded-[14px] bg-white/[.06] p-2 hover:bg-white/[.12]">
                  <span className="num w-5 text-center text-[13.5px] text-ivory/60">{i + 4}</span>
                  <Thumb d={x.d} className="h-10 w-12 shrink-0 rounded-[8px]" />
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{dname(x.d, lang)}</span>
                  <span className="num text-[13.5px] text-ivory/60">{x.score}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== duel */

/** This or that: tap the one you'd rather. Each pick nudges an Elo ranking that both of you build. */
export function Duel({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s, update, me } = useStore();
  const pool = useMemo(() => ALL.filter((d) => monthRating(d, month) !== "avoid"), [month]);
  const [elo, setElo] = useState<Record<string, number>>({});
  const [pair, setPair] = useState<[Destination, Destination] | null>(null);
  const [rounds, setRounds] = useState(0);
  const [flash, setFlash] = useState<0 | 1 | null>(null);
  const next = (e: Record<string, number>) => {
    // favour places with few duels and close ratings so each tap teaches something
    const sorted = [...pool].sort((a, b) => (e[b.id] ?? 1000) - (e[a.id] ?? 1000));
    const i = Math.floor(Math.random() * Math.min(sorted.length, 24));
    const a = sorted[i];
    const near = sorted.filter((x) => x.id !== a.id).sort((x, y) => Math.abs((e[x.id] ?? 1000) - (e[a.id] ?? 1000)) - Math.abs((e[y.id] ?? 1000) - (e[a.id] ?? 1000)) + (Math.random() - 0.5) * 30);
    setPair([a, near[Math.floor(Math.random() * 4)]]);
  };
  useEffect(() => next({}), [pool]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (w: 0 | 1) => {
    if (!pair) return;
    const [a, b] = pair;
    const ra = elo[a.id] ?? 1000, rb = elo[b.id] ?? 1000;
    const ea = 1 / (1 + 10 ** ((rb - ra) / 400));
    const k = 48;
    const na = ra + k * ((w === 0 ? 1 : 0) - ea), nb = rb + k * ((w === 1 ? 1 : 0) - (1 - ea));
    const e = { ...elo, [a.id]: na, [b.id]: nb };
    setElo(e);
    setFlash(w);
    setRounds((r) => r + 1);
    setTimeout(() => {
      setFlash(null);
      next(e);
    }, 380);
  };
  const board = Object.entries(elo)
    .filter(([, r]) => r > 1000)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const save = () => {
    if (!me) return;
    const ids = board.map(([id]) => id);
    update((p) => ({ ...p, rankings: { ...p.rankings, [me.id]: [...ids, ...(p.rankings[me.id] ?? []).filter((x) => !ids.includes(x))] }, shortlist: [...new Set([...p.shortlist, ...ids.slice(0, 3)])] }), { en: "ranked places in the duel", fr: "a classé des lieux en duel" });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea")) return;
      if (e.key === "ArrowLeft") pick(0);
      if (e.key === "ArrowRight") pick(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!pair) return null;
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13.5px] font-semibold tracking-[.12em] text-clay-600 uppercase">{tr("This or that", "Ceci ou cela")}</p>
          <h2 className="display mt-1 text-[32px] leading-tight md:text-[42px]">{tr("Don't think. Just tap.", "Ne réfléchissez pas. Touchez.")}</h2>
        </div>
        <p className="text-[14px] text-ink-3">{tr("Arrow keys work too", "Les flèches marchent aussi")} · <span className="num">{rounds}</span> {tr("duels", "duels")}</p>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="relative grid grid-cols-2 gap-3">
          {pair.map((d, i) => (
            <button
              key={d.id + i}
              onClick={() => pick(i as 0 | 1)}
              className={cx(
                "group relative h-[340px] overflow-hidden rounded-[22px] text-left text-white transition-all duration-300 md:h-[420px]",
                flash === i && "scale-[1.02] ring-4 ring-clay-500",
                flash !== null && flash !== i && "scale-95 opacity-40",
              )}
            >
              <Thumb d={d} className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
              <span className="absolute right-5 bottom-5 left-5">
                <span className="display block text-[26px] leading-tight md:text-[32px]">{dname(d, lang)}</span>
                <span className="mt-1 block text-[14.5px] opacity-85">{tagline(d, lang)}</span>
                <span className="num mt-2 block text-[14px] opacity-80">
                  {monthClimate(d, month)?.hi != null ? `${Math.round(monthClimate(d, month)!.hi)}° · ` : ""}
                  {hoursLabel(d.flightHours)}
                </span>
              </span>
            </button>
          ))}
          <span className="pointer-events-none absolute top-1/2 left-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ivory text-[16px] font-bold shadow-[var(--shadow-3)]">{tr("or", "ou")}</span>
        </div>
        <div className="rounded-[22px] border border-line bg-white p-5">
          <p className="text-[15.5px] font-semibold">{tr("Your ranking so far", "Votre classement")}</p>
          {board.length ? (
            <ol className="mt-3 space-y-2">
              {board.map(([id, r], i) => (
                <li key={id} className="flex items-center gap-2 text-[15px]">
                  <span className="num w-4 text-ink-3">{i + 1}</span>
                  <span className="flex-1 truncate font-semibold">{dname(BY_ID[id], lang)}</span>
                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-linen">
                    <span className="block h-full rounded-full bg-clay-500" style={{ width: `${Math.min(100, (r - 1000) * 1.2)}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-[14.5px] text-ink-3">{tr("Tap a few pairs: your favourites rise here.", "Touchez quelques paires : vos favoris montent ici.")}</p>
          )}
          {board.length >= 3 && (
            <button onClick={save} className="btn btn-primary mt-4 w-full justify-center">
              {tr("Save my top 3 to our shortlist", "Mettre mon top 3 dans la sélection")}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** "+ Any of the N places" select, used next to the couple's own picks. */
function AnyPlace({ onPick, not }: { onPick: (id: string) => void; not?: string }) {
  const { tr, lang } = useT();
  const sorted = useMemo(() => [...ALL].sort((x, y) => dname(x, lang).localeCompare(dname(y, lang), lang)), [lang]);
  return (
    <select value="" onChange={(e) => e.target.value && onPick(e.target.value)} aria-label={tr("Pick any place", "Choisir un lieu")} className="chip !h-8 cursor-pointer !pr-3 !text-[14px]">
      <option value="">{tr(`+ Any of the ${ALL.length} places`, `+ Un des ${ALL.length} lieux`)}</option>
      {sorted.filter((x) => x.id !== not).map((x) => (
        <option key={x.id} value={x.id}>{dname(x, lang)}</option>
      ))}
    </select>
  );
}

/* ================================================================== reveal compare */

/** Two places under one slider: drag to reveal one or the other, the numbers swing with you. */
export function RevealCompare({ month, a: a0, b: b0 }: { month: number; a?: string; b?: string }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  // their own picks first; anything else comes from the full list
  const mine = useMemo(() => [...new Set([...s.shortlist, ...Object.keys(s.hearts)])].filter((id) => BY_ID[id]).slice(0, 5), [s.shortlist, s.hearts]);
  const fallback = useMemo(() => [...ALL].filter((x) => monthRating(x, month) === "great").sort((x, y) => x.flightHours - y.flightHours).map((x) => x.id), [month]);
  const [a, setA] = useState(a0 ?? mine[0] ?? fallback[0]);
  const [b, setB] = useState(b0 ?? mine.find((x) => x !== (a0 ?? mine[0])) ?? fallback.find((x) => x !== a0 && x !== mine[0]) ?? fallback[1]);
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const da = BY_ID[a], db = BY_ID[b];
  const drag = (x: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setPos(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100)));
  };
  if (!da || !db) return null;
  const facts = (d: Destination) => {
    const mc = monthClimate(d, month);
    return [
      { k: tr("High", "Max."), v: mc ? `${Math.round(mc.hi)}°` : "—", n: mc?.hi ?? 0, better: "hi" as const },
      { k: tr("Rain", "Pluie"), v: mc ? `${Math.round(mc.rain)} mm` : "—", n: -(mc?.rain ?? 0), better: "hi" as const },
      { k: tr("Flight", "Vol"), v: hoursLabel(d.flightHours), n: -d.flightHours, better: "hi" as const },
      { k: tr("For two", "À deux"), v: fmtMoney(Math.round(s.trip.nights * d.dailyCost[s.trip.level] + d.flightCost[0] + d.flightCost[1]), lang), n: -(s.trip.nights * d.dailyCost[s.trip.level] + d.flightCost[0] + d.flightCost[1]), better: "hi" as const },
      { k: tr("Season", "Saison"), v: monthRating(d, month) === "great" ? tr("Ideal", "Idéal") : monthRating(d, month) === "fine" ? tr("Fine", "Correct") : tr("Off", "Hors saison"), n: LEVEL[monthRating(d, month)], better: "hi" as const },
    ];
  };
  const fa = facts(da), fb = facts(db);
  const Picker = ({ value, set, not }: { value: string; set: (id: string) => void; not: string }) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {(mine.includes(value) ? mine : [...mine, value]).filter((id) => id !== not).map((id) => (
        <button key={id} onClick={() => set(id)} className={cx("chip !h-8 shrink-0 !text-[14px]", value === id && "!bg-ink !text-ivory")}>
          {dname(BY_ID[id], lang)}
        </button>
      ))}
      <AnyPlace onPick={set} not={not} />
    </div>
  );
  return (
    <section>
      <div className="mb-4">
        <p className="text-[13.5px] font-semibold tracking-[.12em] text-clay-600 uppercase">{tr("Side by side", "Côte à côte")}</p>
        <h2 className="display mt-1 text-[32px] leading-tight md:text-[42px]">{tr("Drag between two trips.", "Glissez entre deux voyages.")}</h2>
      </div>
      <div className="mb-3 grid grid-cols-1 gap-2 md:grid-cols-2">
        <div className="min-w-0"><Picker value={a} set={setA} not={b} /></div>
        <div className="min-w-0 md:flex md:justify-end"><Picker value={b} set={setB} not={a} /></div>
      </div>
      <div
        ref={box}
        className="relative h-[360px] cursor-ew-resize touch-none overflow-hidden rounded-[24px] select-none md:h-[460px]"
        onPointerDown={(e) => {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          drag(e.clientX);
        }}
        onPointerMove={(e) => e.buttons && drag(e.clientX)}
        role="slider"
        aria-valuenow={Math.round(pos)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={tr("Reveal one place or the other", "Révéler un lieu ou l'autre")}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 5));
          if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 5));
        }}
      >
        <Thumb d={db} className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <Thumb d={da} className="absolute inset-0 h-full w-full" />
        </div>
        <div className="absolute inset-y-0 w-[3px] bg-white shadow-[0_0_12px_rgba(0,0,0,.4)]" style={{ left: `calc(${pos}% - 1.5px)` }}>
          <span className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1 rounded-full bg-white shadow-[var(--shadow-3)]"><span className="h-0 w-0 border-y-[5px] border-r-[7px] border-y-transparent border-r-ink" /><span className="h-0 w-0 border-y-[5px] border-l-[7px] border-y-transparent border-l-ink" /></span>
        </div>
        <span className="absolute top-4 left-4 rounded-full bg-black/55 px-3 py-1.5 text-[15.5px] font-semibold text-white" style={{ opacity: pos > 15 ? 1 : 0.3 }}>{dname(da, lang)}</span>
        <span className="absolute top-4 right-4 rounded-full bg-black/55 px-3 py-1.5 text-[15.5px] font-semibold text-white" style={{ opacity: pos < 85 ? 1 : 0.3 }}>{dname(db, lang)}</span>
        <div className="absolute inset-x-3 bottom-3 grid grid-cols-3 gap-1.5 md:inset-x-4 md:bottom-4 md:grid-cols-5 md:gap-2">
          {fa.map((f, i) => {
            const g = fb[i];
            const aw = f.n > g.n, bw = g.n > f.n;
            const showA = pos >= 50;
            const cur = showA ? f : g;
            const win = showA ? aw : bw;
            return (
              <div key={f.k} className={cx("rounded-[14px] px-3 py-2 text-white backdrop-blur-md transition-colors", win ? "bg-[#3f6b35]/85" : "bg-black/45")}>
                <span className="block text-[12.5px] font-semibold tracking-wide uppercase opacity-80">{cur.k}</span>
                <span className="num display block text-[19px]">{cur.v}</span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13.5px]"><SourceTag k={["climate", "prices"]} /><Link href={sectionHref("compare", month, { c: `${a},${b}` })} className="font-semibold text-clay-600 underline">{tr("Full comparison", "Comparaison complète")}</Link></p>
    </section>
  );
}

/* ================================================================== budget builder */

/** Pick a place, drag how comfortable each part is, see the total against your budget. */
export function BudgetBuilder({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  // their own picks first (shortlist, then hearts); any of the places can be chosen from the list
  const mine = useMemo(() => [...new Set([...s.shortlist, ...Object.keys(s.hearts)])].filter((id) => BY_ID[id]).slice(0, 6), [s.shortlist, s.hearts]);
  const [id, setId] = useState(mine[0] ?? [...ALL].filter((x) => monthRating(x, month) === "great").sort((a, b) => a.flightHours - b.flightHours)[0]?.id ?? ALL[0].id);
  const opts = mine.includes(id) ? mine : [...mine, id];
  const [cap, setCap] = useState(s.trip.budget);
  const [fly, setFly] = useState(35);
  const [stay, setStay] = useState(50);
  const [nights, setNights] = useState(s.trip.nights);
  const d = BY_ID[id];
  if (!d) return null;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const daily = stay <= 50 ? lerp(d.dailyCost.budget, d.dailyCost.mid, stay / 50) : lerp(d.dailyCost.mid, d.dailyCost.luxury, (stay - 50) / 50);
  const flights = 2 * lerp(d.flightCost[0], d.flightCost[1], fly / 100);
  const days = nights * daily;
  const total = Math.round(flights + days);
  const scale = Math.max(cap, total) * 1.08;
  const flyLabel = fly < 34 ? tr("Cheapest, with stops", "Le moins cher, avec escales") : fly < 67 ? tr("Good economy, fewer stops", "Bonne éco, moins d'escales") : tr("Premium or business", "Premium ou affaires");
  const stayLabel = stay < 34 ? tr("Simple guesthouses", "Maisons d'hôtes simples") : stay < 67 ? tr("Nice hotels, good dinners", "Beaux hôtels, bons dîners") : tr("Palaces and villas", "Palaces et villas");
  const others = ALL.filter((x) => x.id !== d.id && monthRating(x, month) !== "avoid" && 2 * lerp(x.flightCost[0], x.flightCost[1], fly / 100) + nights * (stay <= 50 ? lerp(x.dailyCost.budget, x.dailyCost.mid, stay / 50) : lerp(x.dailyCost.mid, x.dailyCost.luxury, (stay - 50) / 50)) <= cap).length;
  return (
    <section className="rounded-[28px] border border-line bg-white p-5 md:p-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13.5px] font-semibold tracking-[.12em] text-clay-600 uppercase">{tr("Budget builder", "Construire le budget")}</p>
          <h2 className="display mt-1 text-[32px] leading-tight md:text-[42px]">{tr("How nice can it be?", "Jusqu'où se faire plaisir ?")}</h2>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-1.5">
          {opts.map((x) => (
            <button key={x} onClick={() => setId(x)} className={cx("chip !h-8 shrink-0 !text-[14px]", id === x && "!bg-ink !text-ivory")}>
              {dname(BY_ID[x], lang)}
            </button>
          ))}
          <AnyPlace onPick={setId} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <label className="block">
            <span className="flex justify-between text-[15px] font-semibold"><span className="flex items-center gap-2"><Icon name="plane" size={16} />{tr("Flights for two", "Vols à deux")}</span><span className="num">{fmtMoney(Math.round(flights), lang)}</span></span>
            <input type="range" min={0} max={100} value={fly} onChange={(e) => setFly(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-sage-600)]" />
            <span className="text-[13.5px] text-ink-3">{flyLabel}</span>
          </label>
          <label className="block">
            <span className="flex justify-between text-[15px] font-semibold"><span className="flex items-center gap-2"><Icon name="bed" size={16} />{tr("Hotels, food and outings", "Hôtels, repas et sorties")}</span><span className="num">{fmtMoney(Math.round(days), lang)}</span></span>
            <input type="range" min={0} max={100} value={stay} onChange={(e) => setStay(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-clay-600)]" />
            <span className="text-[13.5px] text-ink-3">{stayLabel} · {fmtMoney(Math.round(daily), lang)} {tr("a day for two", "par jour à deux")}</span>
          </label>
          <label className="block">
            <span className="flex justify-between text-[15px] font-semibold"><span className="flex items-center gap-2"><Icon name="wallet" size={16} />{tr("Our budget", "Notre budget")}</span><span className="num">{fmtMoney(cap, lang)}</span></span>
            <input type="range" min={2000} max={30000} step={500} value={cap} onChange={(e) => setCap(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-clay-500)]" />
          </label>
          <label className="block">
            <span className="flex justify-between text-[15px] font-semibold"><span className="flex items-center gap-2"><Icon name="calendar" size={16} />{tr("Nights", "Nuits")}</span><span className="num">{nights}</span></span>
            <input type="range" min={5} max={21} value={nights} onChange={(e) => setNights(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-ink)]" />
          </label>
        </div>
        <div>
          <p className="display text-[52px] leading-none">
            <span className="num">{fmtMoney(total, lang)}</span>
          </p>
          <p className={cx("mt-1 text-[15.5px] font-semibold", total <= cap ? "text-sage-700" : "text-clay-600")}>
            {total <= cap ? tr(`${fmtMoney(cap - total, "en")} left in your budget`, `Il reste ${fmtMoney(cap - total, "fr")} dans votre budget`) : tr(`${fmtMoney(total - cap, "en")} over your budget`, `${fmtMoney(total - cap, "fr")} au-dessus du budget`)}
          </p>
          <div className="relative mt-5 h-12 overflow-hidden rounded-[12px] bg-linen">
            <div className="absolute inset-y-0 left-0 bg-sage-500 transition-all duration-300" style={{ width: `${(flights / scale) * 100}%` }} />
            <div className="absolute inset-y-0 bg-clay-400 transition-all duration-300" style={{ left: `${(flights / scale) * 100}%`, width: `${(days / scale) * 100}%` }} />
            <div className="absolute inset-y-0 w-[2px] bg-ink" style={{ left: `${(cap / scale) * 100}%` }} />
            <span className="absolute top-1 text-[12.5px] font-bold text-ink" style={{ left: `calc(${(cap / scale) * 100}% + 4px)` }}>{tr("budget", "budget")}</span>
          </div>
          <div className="mt-2 flex gap-4 text-[13.5px] text-ink-3">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-sage-500" />{tr("Flights", "Vols")}</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-clay-400" />{tr("On the spot", "Sur place")}</span>
          </div>
          <p className="mt-5 rounded-[14px] bg-linen p-3 text-[14.5px]">
            {tr(`At this comfort, ${others} other places in season fit your budget.`, `À ce niveau de confort, ${others} autres lieux de saison entrent dans votre budget.`)}{" "}
            <Link href={sectionHref("budget", month)} className="font-semibold text-clay-600 underline">{tr("See them", "Les voir")}</Link>
          </p>
          <SourceTag k="prices" className="mt-2" />
        </div>
      </div>
    </section>
  );
}

