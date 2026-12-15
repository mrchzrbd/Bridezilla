"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import { REGIONS, REGION_FR, VIBES, VIBE_FR, VIBE_LABELS, type Destination, type Region, type Vibe } from "@/data/types";
import { useForYou } from "@/lib/suggest";
import { estimateTotal, fitParts, hoursLabel, monthRating, norm, haystack, sumParts, tagline, dname, timeDiffLabel, type MonthRating, type ScorePart } from "@/lib/logic";
import { MONTHS, MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { countryName, flag } from "@/lib/countries";
import { kmFromParis, monthClimate, photoUrl, useGallery, type MonthClimate } from "@/lib/live";
import { usePhoto, useHeart } from "@/components/DestinationCard";
import { ScoreWhy } from "@/components/Trust";
import { Icon } from "@/components/Icon";
import { HeartButton, Photo, PopNumber, SearchInput, Tip, cx, useMediaQuery } from "@/components/ui";
import { VISA_SHORT, useCoupleVisa, type CoupleVisa } from "@/components/Visa";
import { ExploreMap, type ExplorePin } from "@/components/ExploreMap";

/* ------------------------------------------------------------------ state */

type Sort = "fit" | "cost" | "flight" | "warm" | "name";
type ColorBy = "fit" | "weather" | "price" | "visa";
type View = "list" | "grid" | "seasons";

interface WS {
  q: string;
  months: number[];
  vibes: Vibe[];
  regions: Region[];
  budget: [number, number] | null;
  hours: number | null;
  direct: boolean;
  visaFree: boolean;
  warm: number | null;
  sort: Sort;
  view: View;
  color: ColorBy;
  compare: string[];
}

const EMPTY: WS = { q: "", months: [], vibes: [], regions: [], budget: null, hours: null, direct: false, visaFree: false, warm: null, sort: "fit", view: "list", color: "fit", compare: [] };

function fromUrl(sp: URLSearchParams): WS {
  const list = (k: string) => (sp.get(k) ? sp.get(k)!.split(",").filter(Boolean) : []);
  const b = list("b").map(Number);
  return {
    q: sp.get("q") ?? "",
    months: list("m").map(Number).filter((n) => n >= 1 && n <= 12),
    vibes: (sp.get("vibe") ? [sp.get("vibe")!] : list("v")).filter((v) => (VIBES as readonly string[]).includes(v)) as Vibe[],
    regions: (sp.get("region") ? [sp.get("region")!] : list("r")).filter((r) => (REGIONS as readonly string[]).includes(r)) as Region[],
    budget: b.length === 2 && b.every(Number.isFinite) ? [b[0], b[1]] : null,
    hours: sp.get("h") ? Number(sp.get("h")) : sp.get("easy") ? 4 : null,
    direct: sp.get("direct") === "1",
    visaFree: sp.get("visa") === "1",
    warm: sp.get("warm") ? Number(sp.get("warm")) : null,
    sort: (sp.get("sort") as Sort) || "fit",
    view: (sp.get("view") as View) === "grid" || sp.get("view") === "seasons" ? (sp.get("view") as View) : sp.get("compare") === "seasons" ? "seasons" : "list",
    color: (sp.get("color") as ColorBy) || "fit",
    compare: list("c").filter((id) => BY_ID[id]).slice(0, 4),
  };
}
function toUrl(w: WS) {
  const p = new URLSearchParams();
  if (w.q) p.set("q", w.q);
  if (w.months.length) p.set("m", w.months.join(","));
  if (w.vibes.length) p.set("v", w.vibes.join(","));
  if (w.regions.length) p.set("r", w.regions.join(","));
  if (w.budget) p.set("b", w.budget.join(","));
  if (w.hours != null) p.set("h", String(w.hours));
  if (w.direct) p.set("direct", "1");
  if (w.visaFree) p.set("visa", "1");
  if (w.warm != null) p.set("warm", String(w.warm));
  if (w.sort !== "fit") p.set("sort", w.sort);
  if (w.view !== "list") p.set("view", w.view);
  if (w.color !== "fit") p.set("color", w.color);
  if (w.compare.length) p.set("c", w.compare.join(","));
  p.set("s", "places");
  return `/discover?${p.toString()}`;
}

/* ------------------------------------------------------------------ rows */

export interface Row {
  d: Destination;
  total: number;
  km: number;
  hours: number;
  month: number;
  mc: MonthClimate | null;
  rating: MonthRating;
  /** best rating over the months they picked */
  bestRating: MonthRating;
  hi: number | null;
  score: number;
  parts: ScorePart[];
  visa: CoupleVisa | null;
}

type Key = "q" | "months" | "vibes" | "regions" | "budget" | "hours" | "direct" | "visaFree" | "warm";
export const RANK: Record<MonthRating, number> = { great: 2, fine: 1, avoid: 0 };

function passes(r: Row, w: WS, skip?: Key, extra?: Partial<WS>) {
  const f = { ...w, ...extra };
  if (skip !== "q" && f.q && !norm(f.q).split(/\s+/).every((x) => haystack(r.d).includes(x))) return false;
  if (skip !== "months" && f.months.length && r.bestRating === "avoid") return false;
  if (skip !== "vibes" && f.vibes.length && !f.vibes.every((v) => (r.d.vibes[v] ?? 0) >= 3)) return false;
  if (skip !== "regions" && f.regions.length && !f.regions.includes(r.d.region)) return false;
  if (skip !== "budget" && f.budget && (r.total < f.budget[0] || r.total > f.budget[1])) return false;
  if (skip !== "hours" && f.hours != null && r.hours > f.hours) return false;
  if (skip !== "direct" && f.direct && !r.d.direct) return false;
  if (skip !== "visaFree" && f.visaFree && r.visa?.level !== "easy") return false;
  if (skip !== "warm" && f.warm != null && (r.hi ?? -99) < f.warm) return false;
  return true;
}

export const COLORS = { great: "#4f6b3a", fine: "#a3b38a", avoid: "#9a9a92", clay: "#c2643c", ochre: "#c99a2e", ink: "#2a2c27" };


/** One row per place for the months in focus: cost, distance, weather, fit score and entry for both. */
const NO_VIBES: Vibe[] = [];
export function useExploreRows(focus: number[], vibes: Vibe[] = NO_VIBES, monthsPicked = true) {
  const { s } = useStore();
  const fy = useForYou();
  const visa = useCoupleVisa(ALL);
  const mine = useMemo(() => new Map(fy.picks.map((p) => [p.d.id, p])), [fy.picks]);
  const focusKey = focus.join(",");
  const rows: Row[] = useMemo(
    () =>
      ALL.map((d) => {
        const ratings = focus.map((m) => ({ m, r: monthRating(d, m), mc: monthClimate(d, m) }));
        const best = ratings.slice().sort((a, b) => RANK[b.r] - RANK[a.r] || (b.mc?.comfort ?? 0) - (a.mc?.comfort ?? 0))[0];
        const useMine = !vibes.length && !monthsPicked && mine.get(d.id);
        const parts = useMine ? mine.get(d.id)!.parts : fitParts(d, { vibes, month: best.m, nights: s.trip.nights, budget: s.trip.budget });
        return {
          d,
          total: estimateTotal(d, s.trip.nights, s.trip.level),
          km: kmFromParis(d),
          hours: d.flightHours,
          month: best.m,
          mc: best.mc,
          rating: best.r,
          bestRating: best.r,
          hi: best.mc ? Math.round(best.mc.hi) : null,
          score: useMine ? mine.get(d.id)!.score : sumParts(parts),
          parts,
          visa: visa.get(d),
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [focusKey, vibes, monthsPicked, mine, s.trip.nights, s.trip.level, s.trip.budget, visa.get],
  );
  return { rows, visa };
}

/* ------------------------------------------------------------------ workspace */

export function Workspace({ onMonth }: { onMonth?: (m: number) => void }) {
  const { s, update, toast } = useStore();
  const { tr, lang } = useT();
  const sp = useSearchParams();
  const router = useRouter();
  const [w, setW] = useState<WS>(() => fromUrl(new URLSearchParams(sp.toString())));
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState<string[] | null>(null);
  const [shown, setShown] = useState(24);
  const [mobileMap, setMobileMap] = useState(false);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const wide = useMediaQuery("(min-width: 1024px)");
  const huge = useMediaQuery("(min-width: 1760px)");
  const [mapStrip, setMapStrip] = useState(true);
  const set = useCallback((patch: Partial<WS>) => setW((x) => ({ ...x, ...patch })), []);

  // links from elsewhere (home, search) can still set a mood, region or month
  const spKey = sp.toString();
  useEffect(() => {
    const next = fromUrl(new URLSearchParams(spKey));
    setW((x) => (toUrl(x) === toUrl(next) ? x : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spKey]);
  // every change goes in the address, so a view can be shared
  useEffect(() => {
    const t = setTimeout(() => {
      const url = toUrl(w);
      if (url !== `/discover${spKey ? `?${spKey}` : ""}`) router.replace(url, { scroll: false });
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w]);

  const tripMonth = s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7;
  const focus = w.months.length ? w.months : [tripMonth];
  const focusKey = focus.join(",");
  useEffect(() => onMonth?.(focus[0]), [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const { rows, visa } = useExploreRows(focus, w.vibes, w.months.length > 0);

  const results = useMemo(() => {
    const list = rows.filter((r) => passes(r, w));
    const by: Record<Sort, (a: Row, b: Row) => number> = {
      fit: (a, b) => b.score - a.score || a.hours - b.hours,
      cost: (a, b) => a.total - b.total,
      flight: (a, b) => a.hours - b.hours,
      warm: (a, b) => (b.hi ?? -99) - (a.hi ?? -99),
      name: (a, b) => dname(a.d, lang).localeCompare(dname(b.d, lang)),
    };
    return list.sort(by[w.sort]);
  }, [rows, w, lang]);

  const listed = useMemo(() => (inView && visible ? results.filter((r) => visible.includes(r.d.id)) : results), [results, inView, visible]);
  useEffect(() => setShown(24), [w]);

  const activeCount =
    (w.q ? 1 : 0) + w.months.length + w.vibes.length + w.regions.length + (w.budget ? 1 : 0) + (w.hours != null ? 1 : 0) + (w.direct ? 1 : 0) + (w.visaFree ? 1 : 0) + (w.warm != null ? 1 : 0);
  const clear = () => setW((x) => ({ ...EMPTY, view: x.view, color: x.color, compare: x.compare, sort: x.sort }));

  /* map pins */
  const resultIds = useMemo(() => new Set(results.map((r) => r.d.id)), [results]);
  const priceTag = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k€` : `${(n / 1000).toFixed(1).replace(".", lang === "fr" ? "," : ".")}k€`);
  const colorOf = useCallback(
    (r: Row) => {
      if (w.color === "weather") return r.rating === "great" ? COLORS.great : r.rating === "fine" ? COLORS.ochre : COLORS.avoid;
      if (w.color === "price") return r.total <= s.trip.budget * 0.75 ? COLORS.great : r.total <= s.trip.budget ? COLORS.ochre : COLORS.clay;
      if (w.color === "visa") return !r.visa ? COLORS.avoid : r.visa.level === "easy" ? COLORS.great : r.visa.level === "online" ? COLORS.ochre : COLORS.clay;
      return r.score >= 80 ? COLORS.great : r.score >= 65 ? "#7f9563" : r.score >= 50 ? COLORS.ochre : COLORS.avoid;
    },
    [w.color, s.trip.budget],
  );
  const pins: ExplorePin[] = useMemo(
    () =>
      rows
        .filter((r) => resultIds.has(r.d.id) || activeCount > 0)
        .map((r) => ({
          id: r.d.id,
          lat: r.d.lat,
          lon: r.d.lon,
          name: dname(r.d, lang),
          tag: w.color === "weather" && r.hi != null ? `${r.hi}°` : w.color === "fit" ? `${r.score}%` : priceTag(r.total),
          color: colorOf(r),
          dim: !resultIds.has(r.d.id),
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, resultIds, w.color, colorOf, lang, activeCount],
  );
  const arcLabel = (id: string) => {
    const r = rows.find((x) => x.d.id === id);
    if (!r) return "";
    return `${dname(r.d, lang)} · ${r.km.toLocaleString(lang)} km · ${hoursLabel(r.hours)}${r.d.direct ? ` · ${tr("direct", "direct")}` : ""}`;
  };

  const toggleCompare = (id: string) =>
    setW((x) => {
      if (x.compare.includes(id)) return { ...x, compare: x.compare.filter((c) => c !== id) };
      if (x.compare.length >= 4) {
        toast({ text: tr("Compare holds 4 places: remove one first", "La comparaison tient 4 lieux : retirez-en un d'abord"), tone: "default" });
        return x;
      }
      return { ...x, compare: [...x.compare, id] };
    });
  const toggleShortlist = (d: Destination) => {
    const on = s.shortlist.includes(d.id);
    update((p) => ({ ...p, shortlist: on ? p.shortlist.filter((x) => x !== d.id) : [...p.shortlist, d.id] }), on ? undefined : { en: `shortlisted ${d.name}`, fr: `a sélectionné ${dname(d, "fr")}` });
    if (!on) toast({ text: tr(`${d.name} is on the shortlist`, `${dname(d, "fr")} est dans la sélection`), tone: "success" });
  };

  const rowRefs = useRef(new Map<string, HTMLElement>());
  const pick = (id: string) => {
    setSelected(id);
    const el = rowRefs.current.get(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    else {
      const i = listed.findIndex((r) => r.d.id === id);
      if (i >= shown) setShown(i + 6);
      setTimeout(() => rowRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
    }
  };

  const map = (
    <ExploreMap
      pins={pins}
      hover={hover}
      selected={selected}
      arcLabel={arcLabel}
      onHover={setHover}
      onSelect={pick}
      onVisible={(ids) => setVisible(ids)}
      fitKey={inView ? "keep" : `${results.length}:${results.slice(0, 8).map((r) => r.d.id).join()}`}
      ringLabel={(km) => `${km.toLocaleString(lang)} km`}
      className="h-full w-full"
      overlay={
        <>
          <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1 rounded-full bg-white/95 p-1 shadow-[var(--shadow-2)] backdrop-blur" role="radiogroup" aria-label={tr("Colour the pins by", "Colorer les points par")}>
            {(
              [
                ["fit", tr("Fit", "Score")],
                ["weather", tr("Weather", "Météo")],
                ["price", tr("Price", "Prix")],
                ["visa", tr("Visa", "Visa")],
              ] as [ColorBy, string][]
            ).map(([k, label]) => (
              <button key={k} role="radio" aria-checked={w.color === k} onClick={() => set({ color: k })} className={cx("rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-colors", w.color === k ? "bg-ink text-ivory" : "text-ink-2 hover:bg-linen")}>
                {label}
              </button>
            ))}
          </div>
          <label className="absolute top-3 right-3 z-10 flex cursor-pointer items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-[12.5px] font-semibold shadow-[var(--shadow-2)] backdrop-blur">
            <input type="checkbox" checked={inView} onChange={(e) => setInView(e.target.checked)} className="accent-[var(--color-sage-600)]" />
            {tr("Search as I move the map", "Chercher en déplaçant la carte")}
          </label>
          <MapLegend color={w.color} budget={s.trip.budget} month={focus[0]} />
        </>
      }
    />
  );

  const filters = (
    <FilterRail
      w={w}
      set={set}
      rows={rows}
      tripMonth={tripMonth}
      activeCount={activeCount}
      clear={clear}
      visaReady={!!rows[0]?.visa || visa.missingNationality.length > 0}
      visaMissing={visa.missingNationality.length > 0}
    />
  );

  return (
    <section id="browse" className="scroll-mt-16">
      {/* header */}
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-[34px] leading-none md:text-[46px]">
            {tr("All", "Tous les")} <span className="text-clay-600 italic">{tr("places", "lieux")}</span>
          </h1>
          <p className="mt-2 text-[14px] text-ink-3" aria-live="polite">
            <span className="num font-semibold text-ink">
              <PopNumber value={listed.length} />
            </span>{" "}
            {tr(`of ${ALL.length} places`, `lieux sur ${ALL.length}`)}
            {w.months.length > 0 && ` · ${tr("good in", "bien en")} ${w.months.map((m) => MONTHS_LONG[lang][m - 1]).join(tr(" or ", " ou "))}`}
            {inView && ` · ${tr("in the map view", "dans la carte")}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Seg
            label={tr("Sort", "Trier")}
            value={w.sort}
            onChange={(v) => set({ sort: v })}
            options={[
              ["fit", tr("For you", "Pour vous")],
              ["cost", tr("Cheapest", "Moins cher")],
              ["flight", tr("Closest", "Plus proche")],
              ["warm", tr("Warmest", "Plus chaud")],
              ["name", "A–Z"],
            ]}
          />
          <Seg
            label={tr("View", "Affichage")}
            value={w.view}
            onChange={(v) => set({ view: v })}
            options={[
              ["list", tr("List", "Liste")],
              ["grid", tr("Photos", "Photos")],
              ["seasons", tr("Seasons", "Saisons")],
            ]}
          />
        </div>
      </header>

      <ActivePills w={w} set={set} clear={clear} />

      {/* phone: filters and map inline, never a sheet over the results */}
      {!wide && (
        <div className="sticky top-[113px] z-20 -mx-4 mb-3 flex gap-2 border-b border-line bg-ivory/95 px-4 py-2 backdrop-blur">
          <button className={cx("chip", mobileFilters && "!bg-ink !text-ivory")} onClick={() => setMobileFilters(!mobileFilters)} aria-expanded={mobileFilters}>
            <Icon name="sliders" size={15} /> {tr("Filters", "Filtres")} {activeCount > 0 && <span className="num">· {activeCount}</span>}
          </button>
          <button className={cx("chip", mobileMap && "!bg-ink !text-ivory")} onClick={() => setMobileMap(!mobileMap)} aria-pressed={mobileMap}>
            <Icon name="map" size={15} /> {mobileMap ? tr("Hide map", "Masquer la carte") : tr("Map", "Carte")}
          </button>
        </div>
      )}
      {!wide && mobileFilters && <div className="mb-4 rounded-[var(--radius-lg)] bg-white p-4 shadow-[var(--shadow-1)]">{filters}</div>}
      {!wide && mobileMap && <div className="mb-4 h-[60svh] overflow-hidden rounded-[var(--radius-lg)]">{map}</div>}

      {w.compare.length > 0 && compareOpen && <CompareTable ids={w.compare} rows={rows} onRemove={toggleCompare} onClose={() => setCompareOpen(false)} />}

      <div className="grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)] min-[1760px]:grid-cols-[270px_minmax(0,1fr)_minmax(0,1fr)]">
        {wide && (
          <aside className="sticky top-[130px] max-h-[calc(100svh-9rem)] self-start overflow-y-auto pr-1 pb-6" aria-label={tr("Filters", "Filtres")}>
            {filters}
          </aside>
        )}

        <div className="min-w-0">
          {wide && !huge && (
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[13px] text-ink-3">{tr("Hover a place to see its flight line from Paris", "Survolez un lieu pour voir sa ligne de vol depuis Paris")}</p>
                <button className="chip !h-8 !text-[12.5px]" onClick={() => setMapStrip(!mapStrip)} aria-expanded={mapStrip}>
                  <Icon name="map" size={14} /> {mapStrip ? tr("Hide map", "Masquer la carte") : tr("Show map", "Afficher la carte")}
                </button>
              </div>
              {mapStrip && <div className="h-[380px] overflow-hidden rounded-[var(--radius-lg)] shadow-[var(--shadow-1)]">{map}</div>}
            </div>
          )}
          {!listed.length ? (
            <NoMatch rows={rows} w={w} set={set} clear={clear} inView={inView} />
          ) : w.view === "seasons" ? (
            <SeasonsTable rows={listed} highlight={focus} />
          ) : (
            <>
              <div className={cx(w.view === "grid" ? "grid gap-4 sm:grid-cols-2" : "space-y-3")}>
                {listed.slice(0, shown).map((r, i) => (
                  <ResultRow
                    key={r.d.id}
                    r={r}
                    grid={w.view === "grid"}
                    i={i}
                    active={hover === r.d.id || selected === r.d.id}
                    compared={w.compare.includes(r.d.id)}
                    shortlisted={s.shortlist.includes(r.d.id)}
                    onHover={setHover}
                    onCompare={() => toggleCompare(r.d.id)}
                    onShortlist={() => toggleShortlist(r.d)}
                    refCb={(el) => (el ? rowRefs.current.set(r.d.id, el) : rowRefs.current.delete(r.d.id))}
                  />
                ))}
              </div>
              {shown < listed.length && (
                <div className="mt-6 flex flex-col items-center gap-2">
                  <div className="h-1 w-48 overflow-hidden rounded-full bg-linen">
                    <div className="h-full bg-sage-500 transition-all" style={{ width: `${(shown / listed.length) * 100}%` }} />
                  </div>
                  <p className="num text-[12.5px] text-ink-3">{tr(`${shown} of ${listed.length}`, `${shown} sur ${listed.length}`)}</p>
                  <button className="btn btn-secondary" onClick={() => setShown((n) => n + 24)}>
                    {tr("Show more", "Voir plus")}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {huge && (<div className="sticky top-[130px] h-[calc(100svh-9rem)] overflow-hidden rounded-[var(--radius-lg)] shadow-[var(--shadow-1)]">{map}</div>
        )}
      </div>

      <CompareTray ids={w.compare} open={compareOpen} onOpen={() => { setCompareOpen(true); document.getElementById("browse")?.scrollIntoView({ behavior: "smooth" }); }} onClose={() => setCompareOpen(false)} onRemove={toggleCompare} onClear={() => set({ compare: [] })} />
    </section>
  );
}

/* ------------------------------------------------------------------ pieces */

function Seg<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div role="radiogroup" aria-label={label} className="scroll-x flex max-w-full rounded-full bg-linen p-1">
      {options.map(([v, l]) => (
        <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cx("rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-all", value === v ? "bg-white text-ink shadow-[var(--shadow-1)]" : "text-ink-3 hover:text-ink")}>
          {l}
        </button>
      ))}
    </div>
  );
}

function RailSection({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="border-b border-line py-4 first:pt-0 last:border-0">
      <div className="mb-2.5 flex items-center justify-between">
        <p className="text-[12.5px] font-semibold tracking-wide text-ink-3 uppercase">{title}</p>
        {action}
      </div>
      {children}
    </section>
  );
}

function FilterRail({ w, set, rows, tripMonth, activeCount, clear, visaReady, visaMissing }: { w: WS; set: (p: Partial<WS>) => void; rows: Row[]; tripMonth: number; activeCount: number; clear: () => void; visaReady: boolean; visaMissing: boolean }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  // how many places each option would give, with everything else as it is
  const countWith = (extra: Partial<WS>, _key?: Key) => rows.filter((r) => passes(r, w, undefined, extra)).length;
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const totals = rows.map((r) => r.total);
  const tMax = Math.ceil(Math.max(...totals) / 1000) * 1000;
  const great = (m: number) => rows.filter((r) => monthRating(r.d, m) === "great").length;

  return (
    <div>
      <div className="mb-4">
        <SearchInput value={w.q} onChange={(q) => set({ q })} placeholder={tr("Place, country, activity, dish…", "Lieu, pays, activité, plat…")} />
      </div>

      <RailSection
        title={tr("When", "Quand")}
        action={w.months.length > 0 ? <button className="text-[12.5px] font-semibold text-sage-700" onClick={() => set({ months: [] })}>{tr("Any", "Peu importe")}</button> : <span className="text-[12px] text-ink-3">{tr(`Trip: ${MONTHS_LONG.en[tripMonth - 1]}`, `Voyage : ${MONTHS_LONG.fr[tripMonth - 1]}`)}</span>}
      >
        <div className="grid grid-cols-6 gap-1">
          {MONTHS[lang].map((name, i) => {
            const m = i + 1, on = w.months.includes(m), n = great(m);
            return (
              <Tip key={m} text={tr(`${n} places ideal in ${MONTHS_LONG.en[i]}`, `${n} lieux idéaux en ${MONTHS_LONG.fr[i]}`)}>
                <button
                  aria-pressed={on}
                  onClick={() => set({ months: toggle(w.months, m).sort((a, b) => a - b) })}
                  className={cx("relative flex h-12 w-full flex-col items-center justify-end overflow-hidden rounded-[10px] pb-1 text-[11.5px] capitalize transition-colors", on ? "bg-ink text-ivory" : m === tripMonth ? "bg-white ring-1 ring-clay-300" : "bg-white hover:bg-sand/60")}
                >
                  <span className={cx("absolute inset-x-0 bottom-0", on ? "bg-clay-500/70" : "bg-sage-200/80")} style={{ height: `${Math.round((n / rows.length) * 100)}%` }} />
                  <span className="relative num text-[12px] font-semibold">{n}</span>
                  <span className="relative leading-none">{mon3(name)}</span>
                </button>
              </Tip>
            );
          })}
        </div>
        <p className="mt-2 text-[12px] text-ink-3">{tr("Pick one or several. Bars: places at their best.", "Un ou plusieurs mois. Barres : lieux au mieux.")}</p>
      </RailSection>

      <RailSection title={tr("Mood", "Envie")}>
        <div className="flex flex-wrap gap-1.5">
          {VIBES.map((v) => {
            const on = w.vibes.includes(v);
            const n = on ? null : countWith({ vibes: [...w.vibes, v] }, "q");
            return (
              <button key={v} className="chip !h-8 !px-3 !text-[12.5px]" aria-pressed={on} disabled={n === 0} onClick={() => set({ vibes: toggle(w.vibes, v) })}>
                {lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]}
                {n != null && <span className="num opacity-50">{n}</span>}
              </button>
            );
          })}
        </div>
      </RailSection>

      <RailSection title={tr("Where", "Où")}>
        <div className="flex flex-wrap gap-1.5">
          {REGIONS.map((r) => {
            const on = w.regions.includes(r);
            const n = countWith({ regions: [r] }, "q");
            return (
              <button key={r} className="chip !h-8 !px-3 !text-[12.5px]" aria-pressed={on} disabled={!on && n === 0} onClick={() => set({ regions: toggle(w.regions, r) })}>
                {lang === "fr" ? REGION_FR[r] : r}
                <span className="num opacity-50">{n}</span>
              </button>
            );
          })}
        </div>
      </RailSection>

      <RailSection title={tr(`Total for two · ${s.trip.nights} nights`, `Total à deux · ${s.trip.nights} nuits`)}>
        <HistoRange
          values={totals}
          min={0}
          max={tMax}
          step={250}
          value={w.budget ?? [0, tMax]}
          onChange={(v) => set({ budget: v[0] <= 0 && v[1] >= tMax ? null : v })}
          format={(n) => fmtMoney(n, lang)}
          label={tr("Total for two", "Total à deux")}
          mark={s.trip.budget}
          markLabel={tr("our budget", "notre budget")}
        />
        <button className="mt-2 text-[12.5px] font-semibold text-sage-700 hover:underline" onClick={() => set({ budget: [0, s.trip.budget] })}>
          {tr(`Within our ${fmtMoney(s.trip.budget, lang)}`, `Dans nos ${fmtMoney(s.trip.budget, lang)}`)}
        </button>
      </RailSection>

      <RailSection title={tr("Door to door from Paris", "Porte à porte depuis Paris")}>
        <HistoRange
          values={rows.map((r) => r.hours)}
          min={0}
          max={26}
          step={0.5}
          single
          value={[0, w.hours ?? 26]}
          onChange={(v) => set({ hours: v[1] >= 26 ? null : v[1] })}
          format={(n) => (n >= 26 ? tr("any", "peu importe") : hoursLabel(n))}
          label={tr("Max travel time", "Trajet maximum")}
        />
        <div className="mt-3 space-y-2">
          <Switch on={w.direct} onChange={(direct) => set({ direct })} label={tr("Direct flight from Paris", "Vol direct depuis Paris")} count={countWith({ direct: true }, "direct")} />
          <Switch
            on={w.visaFree}
            onChange={(visaFree) => set({ visaFree })}
            label={tr("No visa for either of us", "Aucun visa pour nous deux")}
            count={visaReady && !visaMissing ? countWith({ visaFree: true }, "visaFree") : undefined}
            hint={visaMissing ? tr("Add both nationalities first", "Ajoutez d'abord vos nationalités") : undefined}
            disabled={visaMissing}
          />
        </div>
      </RailSection>

      <RailSection title={tr("Warmth", "Chaleur")}>
        <div className="flex flex-wrap gap-1.5">
          {[null, 20, 24, 28].map((t) => (
            <button key={String(t)} className="chip !h-8 !px-3 !text-[12.5px]" aria-pressed={w.warm === t} onClick={() => set({ warm: t })}>
              {t == null ? tr("Any", "Peu importe") : `${t}°+`}
              {t != null && <span className="num opacity-50">{countWith({ warm: t }, "warm")}</span>}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[12px] text-ink-3">{tr("Average daytime high in your month, 25 years of NASA data.", "Maximale moyenne du mois choisi, 25 ans de données NASA.")}</p>
      </RailSection>

      {activeCount > 0 && (
        <button className="btn btn-ghost mt-2 w-full" onClick={clear}>
          <Icon name="x" size={15} /> {tr(`Clear filters (${activeCount})`, `Effacer les filtres (${activeCount})`)}
        </button>
      )}
    </div>
  );
}

function Switch({ on, onChange, label, count, hint, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; count?: number; hint?: string; disabled?: boolean }) {
  return (
    <button role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 text-left disabled:opacity-50">
      <span className={cx("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-sage-600" : "bg-line")}>
        <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
      </span>
      <span className="flex-1 text-[13.5px] leading-tight">
        {label}
        {hint && <span className="block text-[12px] text-ink-3">{hint}</span>}
      </span>
      {count != null && !on && <span className="num text-[12px] text-ink-3">{count}</span>}
    </button>
  );
}

/** A range slider over a histogram of every place, so you see what each move keeps. */
function HistoRange({ values, min, max, step, value, onChange, format, label, single, mark, markLabel }: { values: number[]; min: number; max: number; step: number; value: [number, number]; onChange: (v: [number, number]) => void; format: (n: number) => string; label: string; single?: boolean; mark?: number; markLabel?: string }) {
  const BINS = 26;
  const bins = Array.from({ length: BINS }, (_, i) => {
    const a = min + ((max - min) * i) / BINS, b = min + ((max - min) * (i + 1)) / BINS;
    return { a, b, n: values.filter((v) => v >= a && (i === BINS - 1 ? v <= b : v < b)).length };
  });
  const top = Math.max(...bins.map((b) => b.n), 1);
  const pct = (v: number) => ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * 100;
  const inside = values.filter((v) => v >= value[0] && v <= value[1]).length;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-[13px]">
        <span className="num font-semibold">{single ? `≤ ${format(value[1])}` : `${format(value[0])} – ${format(value[1])}`}</span>
        <span className="num text-[12px] text-ink-3">{inside} / {values.length}</span>
      </div>
      <div className="relative h-12">
        <div className="absolute inset-x-0 bottom-2 flex h-10 items-end gap-[2px]">
          {bins.map((b, i) => (
            <span key={i} className={cx("flex-1 rounded-t-[2px] transition-colors", b.b > value[0] && b.a < value[1] ? "bg-sage-500" : "bg-line")} style={{ height: `${Math.max(4, (b.n / top) * 100)}%` }} />
          ))}
        </div>
        {mark != null && mark > min && mark < max && (
          <span className="pointer-events-none absolute bottom-2 h-10 border-l-2 border-dashed border-clay-500" style={{ left: `${pct(mark)}%` }} title={markLabel}>
            <span className="absolute -top-4 -translate-x-1/2 text-[10.5px] font-semibold whitespace-nowrap text-clay-700">{markLabel}</span>
          </span>
        )}
        <div className="absolute inset-x-0 bottom-1.5 h-1 rounded-full bg-line">
          <div className="absolute h-1 rounded-full bg-ink" style={{ left: `${pct(value[0])}%`, right: `${100 - pct(value[1])}%` }} />
        </div>
        {!single && (
          <input aria-label={`${label}, min`} type="range" min={min} max={max} step={step} value={value[0]} onChange={(e) => onChange([Math.min(Number(e.target.value), value[1] - step), value[1]])} className="dual absolute inset-x-0 bottom-0 w-full" />
        )}
        <input aria-label={single ? label : `${label}, max`} type="range" min={min} max={max} step={step} value={value[1]} onChange={(e) => onChange([value[0], Math.max(Number(e.target.value), value[0] + step)])} className="dual absolute inset-x-0 bottom-0 w-full" />
      </div>
      <style>{`
        .dual{appearance:none;-webkit-appearance:none;background:none;pointer-events:none;height:16px;margin:0}
        .dual::-webkit-slider-thumb{-webkit-appearance:none;pointer-events:auto;width:18px;height:18px;border-radius:99px;background:#fff;border:2px solid var(--color-ink);box-shadow:0 1px 4px rgb(0 0 0/.25);cursor:grab}
        .dual::-moz-range-thumb{pointer-events:auto;width:16px;height:16px;border-radius:99px;background:#fff;border:2px solid var(--color-ink);cursor:grab}
        .dual:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px rgb(111 125 92/.35)}
      `}</style>
    </div>
  );
}

function ActivePills({ w, set, clear }: { w: WS; set: (p: Partial<WS>) => void; clear: () => void }) {
  const { tr, lang } = useT();
  const pills: { label: string; off: () => void }[] = [
    ...(w.q ? [{ label: `“${w.q}”`, off: () => set({ q: "" }) }] : []),
    ...w.months.map((m) => ({ label: MONTHS_LONG[lang][m - 1], off: () => set({ months: w.months.filter((x) => x !== m) }) })),
    ...w.vibes.map((v) => ({ label: lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v], off: () => set({ vibes: w.vibes.filter((x) => x !== v) }) })),
    ...w.regions.map((r) => ({ label: lang === "fr" ? REGION_FR[r] : r, off: () => set({ regions: w.regions.filter((x) => x !== r) }) })),
    ...(w.budget ? [{ label: `${fmtMoney(w.budget[0], lang)} – ${fmtMoney(w.budget[1], lang)}`, off: () => set({ budget: null }) }] : []),
    ...(w.hours != null ? [{ label: `≤ ${hoursLabel(w.hours)}`, off: () => set({ hours: null }) }] : []),
    ...(w.direct ? [{ label: tr("Direct", "Direct"), off: () => set({ direct: false }) }] : []),
    ...(w.visaFree ? [{ label: tr("No visa", "Sans visa"), off: () => set({ visaFree: false }) }] : []),
    ...(w.warm != null ? [{ label: `${w.warm}°+`, off: () => set({ warm: null }) }] : []),
  ];
  if (!pills.length) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-1.5">
      {pills.map((p) => (
        <button key={p.label} onClick={p.off} className="flex items-center gap-1.5 rounded-full bg-ink py-1 pr-2 pl-3 text-[12.5px] font-semibold text-ivory capitalize transition-transform hover:scale-[1.03]" style={{ animation: "pop 240ms var(--ease-spring) both" }}>
          {p.label} <Icon name="x" size={13} />
        </button>
      ))}
      <button className="ml-1 text-[12.5px] font-semibold text-sage-700 hover:underline" onClick={clear}>
        {tr("Clear all", "Tout effacer")}
      </button>
    </div>
  );
}

function MapLegend({ color, budget, month }: { color: ColorBy; budget: number; month: number }) {
  const { tr, lang } = useT();
  const items: [string, string][] =
    color === "weather"
      ? [[COLORS.great, tr("Ideal", "Idéal")], [COLORS.ochre, tr("Fine", "Correct")], [COLORS.avoid, tr("Off-season", "Hors saison")]]
      : color === "price"
        ? [[COLORS.great, `≤ ${fmtMoney(budget * 0.75, lang)}`], [COLORS.ochre, `≤ ${fmtMoney(budget, lang)}`], [COLORS.clay, tr("Over budget", "Hors budget")]]
        : color === "visa"
          ? [[COLORS.great, tr("No visa", "Sans visa")], [COLORS.ochre, tr("Online form", "En ligne")], [COLORS.clay, tr("Visa to plan", "Visa à prévoir")]]
          : [[COLORS.great, "80%+"], ["#7f9563", "65–79%"], [COLORS.ochre, "50–64%"], [COLORS.avoid, "< 50%"]];
  return (
    <div className="absolute bottom-3 left-3 z-10 rounded-[12px] bg-white/95 px-3 py-2 text-[11.5px] shadow-[var(--shadow-2)] backdrop-blur">
      <p className="mb-1 font-semibold text-ink-2">
        {color === "weather" ? MONTHS_LONG[lang][month - 1] : color === "price" ? tr("Total for two", "Total à deux") : color === "visa" ? tr("For both of you", "Pour vous deux") : tr("Fit for you", "Pour vous")}
      </p>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {items.map(([c, l]) => (
          <span key={l} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} /> {l}
          </span>
        ))}
      </div>
      <p className="mt-1 text-ink-3">{tr("Dashed rings: km from Paris", "Cercles : km depuis Paris")}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ result row */

function ResultRow({ r, grid, i, active, compared, shortlisted, onHover, onCompare, onShortlist, refCb }: { r: Row; grid: boolean; i: number; active: boolean; compared: boolean; shortlisted: boolean; onHover: (id: string | null) => void; onCompare: () => void; onShortlist: () => void; refCb: (el: HTMLElement | null) => void }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { d } = r;
  const heart = useHeart(d.id);
  const { data } = usePhoto(d);
  const { photos } = useGallery(d.id);
  const strip = photos.length > 1 ? photos.slice(0, 5).map((p) => photoUrl(p, 500)) : [data?.src ?? null];
  const [pic, setPic] = useState(0);
  const mName = MONTHS[lang][r.month - 1];

  const photo = (
    <div className={cx("group/ph relative shrink-0 overflow-hidden bg-linen", grid ? "aspect-[4/3] w-full" : "aspect-[4/3] w-full sm:aspect-auto sm:w-[220px]")}>
      <Photo src={strip[pic] ?? data?.src} alt={dname(d, lang)} className="absolute inset-0 h-full w-full" priority={i < 2} />
      {strip.length > 1 && (
        <>
          <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1">
            {strip.map((_, k) => (
              <span key={k} className={cx("h-1.5 rounded-full bg-white transition-all", k === pic ? "w-4 opacity-100" : "w-1.5 opacity-60")} />
            ))}
          </div>
          {(["‹", "›"] as const).map((ch, k) => (
            <button
              key={ch}
              aria-label={k ? tr("Next photo", "Photo suivante") : tr("Previous photo", "Photo précédente")}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setPic((p) => (p + (k ? 1 : -1) + strip.length) % strip.length);
              }}
              className={cx("absolute top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[18px] leading-none opacity-0 shadow transition-opacity group-hover/ph:opacity-100 focus-visible:opacity-100", k ? "right-2" : "left-2")}
            >
              {ch}
            </button>
          ))}
        </>
      )}
      <span className={cx("absolute top-2 left-2 badge backdrop-blur", r.rating === "great" ? "bg-sage-600/90 text-white" : r.rating === "fine" ? "bg-white/90 text-ink" : "bg-black/50 text-white")}>
        {r.rating === "great" ? tr("Ideal", "Idéal") : r.rating === "fine" ? tr("Fine", "Correct") : tr("Off-season", "Hors saison")} · {mName}
      </span>
    </div>
  );

  return (
    <article
      ref={refCb}
      onMouseEnter={() => onHover(d.id)}
      onMouseLeave={() => onHover(null)}
      className={cx("group relative flex overflow-hidden rounded-[var(--radius-lg)] bg-white transition-all duration-200", grid ? "flex-col" : "flex-col sm:flex-row", active ? "shadow-[var(--shadow-3)] ring-2 ring-sage-400" : "shadow-[var(--shadow-1)] hover:shadow-[var(--shadow-2)]")}
      style={{ animation: `fade-up 380ms ${Math.min(i % 24, 8) * 35}ms both` }}
    >
      <Link href={`/destinations/${d.id}`} className="contents">
        {photo}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-ink-3">
              {flag(d.countryCode)} {countryName(d.countryCode, lang)} · {lang === "fr" ? REGION_FR[d.region] : d.region}
            </p>
            <Link href={`/destinations/${d.id}`} className="display mt-0.5 block text-[21px] leading-tight hover:underline">
              {dname(d, lang)}
            </Link>
            <p className="mt-1 line-clamp-1 text-[13px] text-ink-3">{tagline(d, lang)}</p>
          </div>
          <ScoreWhy score={r.score} parts={r.parts} align="end" compact className="shrink-0" />
        </div>

        {/* the data line: everything needed to compare without clicking */}
        <dl className="mt-3 grid grid-cols-4 gap-x-3 border-t border-line pt-3 text-[12.5px]">
          <Fact k={tr("Flight", "Vol")} v={hoursLabel(r.hours)} sub={d.direct ? tr("direct", "direct") : tr("1+ stop", "escale")} />
          <Fact k={tr("From Paris", "De Paris")} v={`${(r.km / 1000).toFixed(1).replace(".", lang === "fr" ? "," : ".")}k km`} sub={d.timeDiff ? `${d.timeDiff > 0 ? "+" : ""}${d.timeDiff} h` : tr("same time", "même heure")} />
          <Fact k={tr("For two", "À deux")} v={fmtMoney(Math.round(r.total / 100) * 100, lang)} sub={tr(`${s.trip.nights} nights`, `${s.trip.nights} nuits`)} tone={r.total > s.trip.budget ? "clay" : undefined} />
          <Fact k={MONTHS_LONG[lang][r.month - 1].slice(0, 5)} v={r.hi != null ? `${r.hi}°` : "—"} sub={r.mc ? `${Math.round(r.mc.rain)} mm` : undefined} />
        </dl>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px]">
          <span className="font-semibold text-ink-3">{tr("Entry", "Entrée")}</span>
          {r.visa ? (
            r.visa.people.map((p) => (
              <span key={p.traveller.id} className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold", p.result.level === "easy" ? "bg-sage-100 text-sage-800" : p.result.level === "online" ? "bg-ochre-50 text-[#6b4f12]" : p.result.level === "unknown" ? "bg-linen text-ink-2" : "bg-clay-100 text-clay-800")}>
                {p.traveller.name} · {p.result.level === "easy" ? tr("no visa", "sans visa") : VISA_SHORT[p.result.level][lang].toLowerCase()}
              </span>
            ))
          ) : (
            <span className="text-ink-3">…</span>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <HeartButton size="sm" on={heart.mine} partnerOn={heart.theirs} onToggle={() => heart.toggle(dname(d, lang))} label={heart.mine ? tr(`Remove ${d.name} from hearts`, `Retirer ${d.name} des cœurs`) : tr(`Heart ${d.name}`, `Aimer ${d.name}`)} />
          <button onClick={onShortlist} aria-pressed={shortlisted} className={cx("chip !h-8 !px-3 !text-[12.5px]", shortlisted && "!bg-ink !text-ivory")}>
            <Icon name={shortlisted ? "check" : "plus"} size={14} /> {shortlisted ? tr("Shortlisted", "Sélectionné") : tr("Shortlist", "Sélection")}
          </button>
          <button onClick={onCompare} aria-pressed={compared} className={cx("chip !h-8 !px-3 !text-[12.5px]", compared && "!bg-sage-600 !text-white")}>
            <Icon name={compared ? "check" : "sliders"} size={14} /> {tr("Compare", "Comparer")}
          </button>
          <Link href={`/destinations/${d.id}`} className="ml-auto flex items-center gap-1 text-[13px] font-semibold text-sage-700 hover:underline">
            {tr("Open", "Ouvrir")} <Icon name="arrowRight" size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}

function Fact({ k, v, sub, tone }: { k: string; v: string; sub?: string; tone?: "clay" }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{k}</dt>
      <dd className={cx("num mt-0.5 text-[14.5px] font-semibold", tone === "clay" && "text-clay-700")}>{v}</dd>
      {sub && <dd className="truncate text-[11.5px] text-ink-3">{sub}</dd>}
    </div>
  );
}

/* ------------------------------------------------------------------ empty state */

function NoMatch({ rows, w, set, clear, inView }: { rows: Row[]; w: WS; set: (p: Partial<WS>) => void; clear: () => void; inView: boolean }) {
  const { tr, lang } = useT();
  const opts: { label: string; n: number; apply: () => void }[] = [];
  const add = (label: string, skip: Key, patch: Partial<WS>) => opts.push({ label, n: rows.filter((r) => passes(r, w, skip)).length, apply: () => set(patch) });
  if (w.q) add(tr(`Drop “${w.q}”`, `Retirer « ${w.q} »`), "q", { q: "" });
  if (w.months.length) add(tr("Any month", "N'importe quel mois"), "months", { months: [] });
  if (w.vibes.length) add(tr("Any mood", "Toutes les envies"), "vibes", { vibes: [] });
  if (w.regions.length) add(tr("Anywhere", "Partout"), "regions", { regions: [] });
  if (w.budget) add(tr("Any budget", "Tout budget"), "budget", { budget: null });
  if (w.hours != null) add(tr("Any flight time", "Toute durée de vol"), "hours", { hours: null });
  if (w.direct) add(tr("Allow a stop", "Accepter une escale"), "direct", { direct: false });
  if (w.visaFree) add(tr("Allow visas", "Accepter un visa"), "visaFree", { visaFree: false });
  if (w.warm != null) add(tr("Any temperature", "Toute température"), "warm", { warm: null });
  const best = opts.filter((o) => o.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);
  void lang;
  return (
    <div className="rounded-[var(--radius-lg)] border border-dashed border-line bg-white/60 p-8 text-center">
      <Icon name="compass" size={28} className="mx-auto text-ink-3" />
      <p className="display mt-3 text-[24px]">{inView ? tr("Nothing in this part of the map", "Rien dans cette partie de la carte") : tr("Nothing matches all of that", "Rien ne correspond à tout ça")}</p>
      <p className="mt-1 text-[14px] text-ink-3">{inView ? tr("Zoom out or move the map.", "Dézoomez ou déplacez la carte.") : tr("One change brings places back:", "Un seul changement fait revenir des lieux :")}</p>
      {!inView && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {best.map((o) => (
            <button key={o.label} className="btn btn-secondary" onClick={o.apply}>
              {o.label} <span className="num text-sage-700">+{o.n}</span>
            </button>
          ))}
          <button className="btn btn-ghost" onClick={clear}>
            {tr("Clear everything", "Tout effacer")}
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ seasons */

export function SeasonsTable({ rows, highlight }: { rows: Row[]; highlight: number[] }) {
  const { tr, lang } = useT();
  const [by, setBy] = useState<number | null>(null);
  const list = by ? rows.slice().sort((a, b) => RANK[monthRating(b.d, by)] - RANK[monthRating(a.d, by)] || (monthClimate(b.d, by)?.comfort ?? 0) - (monthClimate(a.d, by)?.comfort ?? 0)) : rows;
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-[13px]">
        <thead>
          <tr className="text-ink-3">
            <th className="sticky left-0 z-10 bg-white px-3 py-3 text-left font-semibold">{tr("Place", "Lieu")}</th>
            {MONTHS[lang].map((m, i) => (
              <th key={m} className="px-0.5 py-2 text-center">
                <button onClick={() => setBy(by === i + 1 ? null : i + 1)} className={cx("w-full rounded-md py-1 font-semibold capitalize hover:bg-linen", (by === i + 1 || highlight.includes(i + 1)) && "text-ink", by === i + 1 && "bg-linen")} aria-pressed={by === i + 1} title={tr("Sort by this month", "Trier par ce mois")}>
                  {mon3(m)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.d.id} className="border-t border-line hover:bg-ivory">
              <td className="sticky left-0 z-10 max-w-[180px] truncate bg-white px-3 py-1.5">
                <Link href={`/destinations/${r.d.id}`} className="font-medium hover:underline">
                  {flag(r.d.countryCode)} {dname(r.d, lang)}
                </Link>
              </td>
              {Array.from({ length: 12 }, (_, i) => {
                const rt = monthRating(r.d, i + 1);
                const mc = monthClimate(r.d, i + 1);
                return (
                  <td key={i} className={cx("px-0.5 py-1", highlight.includes(i + 1) && "bg-sage-50")}>
                    <span title={mc ? `${Math.round(mc.hi)}° · ${Math.round(mc.rain)} mm` : rt} className={cx("num mx-auto grid h-6 place-items-center rounded-md text-[10.5px] font-semibold", rt === "great" ? "bg-sage-500 text-white" : rt === "fine" ? "bg-sage-200 text-sage-900" : "bg-linen text-ink-3")}>
                      {mc ? Math.round(mc.hi) : ""}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-5 border-t border-line px-4 py-3 text-[12px] text-ink-3">
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-sage-500" /> {tr("Ideal", "Idéal")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-sage-200" /> {tr("Fine", "Correct")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-linen" /> {tr("Off-season", "Hors saison")}</span>
        <span>{tr("Numbers: average high °C. Tap a month to sort.", "Chiffres : maximale moyenne °C. Touchez un mois pour trier.")}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ compare */

function CompareTray({ ids, open, onOpen, onClose, onRemove, onClear }: { ids: string[]; open: boolean; onOpen: () => void; onClose: () => void; onRemove: (id: string) => void; onClear: () => void }) {
  const { tr, lang } = useT();
  if (!ids.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4" style={{ animation: "fade-up 300ms var(--ease-spring) both" }}>
      <div className="flex max-w-full items-center gap-2 overflow-x-auto rounded-full bg-ink py-2 pr-2 pl-4 text-ivory shadow-[var(--shadow-3)]">
        <span className="text-[13px] font-semibold whitespace-nowrap">{tr("Compare", "Comparer")}</span>
        {ids.map((id) => (
          <span key={id} className="flex items-center gap-1 rounded-full bg-white/12 py-1 pr-1 pl-2.5 text-[12.5px] whitespace-nowrap">
            {flag(BY_ID[id].countryCode)} {dname(BY_ID[id], lang)}
            <button aria-label={tr("Remove", "Retirer")} onClick={() => onRemove(id)} className="grid h-5 w-5 place-items-center rounded-full hover:bg-white/20">
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        {Array.from({ length: 4 - ids.length }, (_, i) => (
          <span key={i} className="hidden h-7 w-16 rounded-full border border-dashed border-white/25 sm:block" />
        ))}
        <button className="rounded-full px-2 text-[12.5px] opacity-70 hover:opacity-100" onClick={onClear}>
          {tr("Clear", "Vider")}
        </button>
        <button className="btn btn-sm !bg-clay-500 !text-white" disabled={ids.length < 2} onClick={open ? onClose : onOpen}>
          {open ? tr("Hide", "Masquer") : ids.length < 2 ? tr("Add one more", "Ajoutez-en un") : tr(`Compare ${ids.length}`, `Comparer ${ids.length}`)}
        </button>
      </div>
    </div>
  );
}

export function CompareTable({ ids, rows, onRemove, onClose }: { ids: string[]; rows: Row[]; onRemove: (id: string) => void; onClose: () => void }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const list = ids.map((id) => rows.find((r) => r.d.id === id)!).filter(Boolean);
  type Line = { label: string; get: (r: Row) => number | null; fmt: (n: number, r: Row) => string; better: "high" | "low" };
  const lines: Line[] = [
    { label: tr("Fit for you", "Score pour vous"), get: (r) => r.score, fmt: (n) => `${n}%`, better: "high" },
    { label: tr("Door to door", "Porte à porte"), get: (r) => r.hours, fmt: (n, r) => `${hoursLabel(n)}${r.d.direct ? ` · ${tr("direct", "direct")}` : ""}`, better: "low" },
    { label: tr("Distance from Paris", "Distance depuis Paris"), get: (r) => r.km, fmt: (n) => `${n.toLocaleString(lang)} km`, better: "low" },
    { label: tr(`Total for two, ${s.trip.nights} nights`, `Total à deux, ${s.trip.nights} nuits`), get: (r) => r.total, fmt: (n) => fmtMoney(Math.round(n / 100) * 100, lang), better: "low" },
    { label: tr("Daily spend for two", "Dépense par jour à deux"), get: (r) => r.d.dailyCost[s.trip.level], fmt: (n) => fmtMoney(n, lang), better: "low" },
    { label: tr("Average high", "Maximale moyenne"), get: (r) => r.hi, fmt: (n, r) => `${n}° · ${MONTHS[lang][r.month - 1]}`, better: "high" },
    { label: tr("Rain that month", "Pluie ce mois-là"), get: (r) => (r.mc ? Math.round(r.mc.rain) : null), fmt: (n) => `${n} mm`, better: "low" },
    { label: tr("Time difference", "Décalage horaire"), get: (r) => Math.abs(r.d.timeDiff), fmt: (_n, r) => timeDiffLabel(r.d.timeDiff, lang), better: "low" },
    { label: tr("Romance", "Romantisme"), get: (r) => r.d.vibes.romance ?? 0, fmt: (n) => `${n}/5`, better: "high" },
    { label: tr("Beach", "Plage"), get: (r) => r.d.vibes.beach ?? 0, fmt: (n) => `${n}/5`, better: "high" },
    { label: tr("Culture", "Culture"), get: (r) => r.d.vibes.culture ?? 0, fmt: (n) => `${n}/5`, better: "high" },
    { label: tr("Adventure", "Aventure"), get: (r) => r.d.vibes.adventure ?? 0, fmt: (n) => `${n}/5`, better: "high" },
  ];
  return (
    <div className="mb-6 overflow-hidden rounded-[var(--radius-lg)] bg-white shadow-[var(--shadow-2)]" style={{ animation: "fade-up 320ms var(--ease-spring) both" }}>
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <p className="display text-[22px]">{tr("Side by side", "Côte à côte")}</p>
        <button className="btn btn-ghost btn-sm" onClick={onClose}>
          <Icon name="x" size={14} /> {tr("Close", "Fermer")}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse text-[13.5px]">
          <thead>
            <tr>
              <th className="w-[200px]" />
              {list.map((r) => (
                <th key={r.d.id} className="px-3 py-3 text-left align-top">
                  <CompareHead r={r} onRemove={() => onRemove(r.d.id)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const vals = list.map((r) => l.get(r));
              const nums = vals.filter((v): v is number => v != null);
              const best = nums.length ? (l.better === "high" ? Math.max(...nums) : Math.min(...nums)) : null;
              const top = Math.max(...nums, 1);
              return (
                <tr key={l.label} className="border-t border-line">
                  <th className="px-5 py-2.5 text-left text-[12.5px] font-semibold text-ink-3">{l.label}</th>
                  {list.map((r, i) => {
                    const v = vals[i];
                    const win = v != null && v === best && nums.length > 1;
                    return (
                      <td key={r.d.id} className="px-3 py-2.5">
                        <div className={cx("num flex items-center gap-1.5", win && "font-semibold text-sage-800")}>
                          {v == null ? "—" : l.fmt(v, r)}
                          {win && <Icon name="check" size={13} />}
                        </div>
                        {v != null && (
                          <div className="mt-1 h-1.5 w-full rounded-full bg-linen">
                            <div className={cx("h-1.5 rounded-full", win ? "bg-sage-500" : "bg-ink-3/40")} style={{ width: `${Math.max(4, (v / top) * 100)}%` }} />
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            <tr className="border-t border-line">
              <th className="px-5 py-2.5 text-left text-[12.5px] font-semibold text-ink-3">{tr("Entry for each of you", "Entrée pour chacun")}</th>
              {list.map((r) => (
                <td key={r.d.id} className="px-3 py-2.5 text-[12.5px]">
                  {r.visa ? r.visa.people.map((p) => <div key={p.traveller.id}>{p.traveller.name}: <b>{VISA_SHORT[p.result.level][lang]}</b></div>) : "…"}
                </td>
              ))}
            </tr>
            <tr className="border-t border-line">
              <th className="px-5 py-2.5 text-left text-[12.5px] font-semibold text-ink-3">{tr("Best months", "Meilleurs mois")}</th>
              {list.map((r) => (
                <td key={r.d.id} className="px-3 py-2.5">
                  <div className="flex gap-[2px]">
                    {Array.from({ length: 12 }, (_, i) => {
                      const rt = monthRating(r.d, i + 1);
                      return <span key={i} title={MONTHS_LONG[lang][i]} className={cx("h-4 flex-1 rounded-[3px]", rt === "great" ? "bg-sage-500" : rt === "fine" ? "bg-sage-200" : "bg-linen")} />;
                    })}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CompareHead({ r, onRemove }: { r: Row; onRemove: () => void }) {
  const { tr, lang } = useT();
  const { data } = usePhoto(r.d);
  return (
    <div className="relative">
      <Photo src={data?.src} alt={dname(r.d, lang)} className="h-32 w-full max-w-[340px] rounded-[12px]" />
      <button onClick={onRemove} aria-label={tr("Remove", "Retirer")} className="absolute top-1.5 right-1.5 grid h-7 w-7 place-items-center rounded-full bg-white/90 shadow">
        <Icon name="x" size={13} />
      </button>
      <Link href={`/destinations/${r.d.id}`} className="display mt-2 block text-[17px] leading-tight hover:underline">
        {flag(r.d.countryCode)} {dname(r.d, lang)}
      </Link>
    </div>
  );
}

/** Three-letter month labels that keep June and July apart in French. */
function mon3(name: string) {
  const n = name.toLowerCase();
  if (n.startsWith("juin")) return "Juin";
  if (n.startsWith("juil")) return "Juil";
  return name.slice(0, 3);
}
