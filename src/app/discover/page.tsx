"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import { REGIONS, REGION_FR, VIBES, VIBE_FR, VIBE_LABELS, type Region, type Vibe } from "@/data/types";
import { useForYou } from "@/lib/suggest";
import { DEFAULT_FILTERS, LEVEL_LABEL, fitParts, sumParts, type ScorePart, hoursLabel, monthRating, search, signals, type Filters, dname } from "@/lib/logic";
import { MONTHS, MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { flag } from "@/lib/countries";
import { DestinationCard, CardSkeleton } from "@/components/DestinationCard";
import { Icon } from "@/components/Icon";
import { Empty, Pagination, Range, SearchInput, Segmented, Sheet, Toggle, cx } from "@/components/ui";
import { MapView, type MapPoint } from "@/components/MapView";
import { useCoupleVisa } from "@/components/Visa";
import { Landing } from "./Landing";

const PER_PAGE = 24;
type View = "grid" | "map" | "seasons";

export default function DiscoverPage() {
  return (
    <Suspense fallback={<GridSkeleton />}>
      <Discover />
    </Suspense>
  );
}

function GridSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

function Discover() {
  const { s } = useStore();
  const { tr, lang } = useT();
  const sp = useSearchParams();
  const router = useRouter();
  const tripMonth = s.trip.start ? Number(s.trip.start.slice(5, 7)) : null;

  const [f, setF] = useState<Filters>(() => ({
    ...DEFAULT_FILTERS,
    nights: s.trip.nights,
    level: s.trip.level,
    vibes: sp.get("vibe") ? [sp.get("vibe") as Vibe] : [],
    regions: sp.get("region") ? [sp.get("region") as Region] : [],
    month: sp.get("month") ? Number(sp.get("month")) : null,
    maxFlight: sp.get("easy") ? 4 : null,
  }));
  const [useTrip, setUseTrip] = useState(true);
  const [within, setWithin] = useState(false);
  const [view, setView] = useState<View>((sp.get("view") as View) || (sp.get("compare") === "seasons" ? "seasons" : "grid"));
  const [page, setPage] = useState(1);
  const [sheet, setSheet] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [landMonth, setLandMonth] = useState<number | null>(null);

  // keep in step with mega-menu links
  useEffect(() => {
    setF((x) => ({
      ...x,
      vibes: sp.get("vibe") ? [sp.get("vibe") as Vibe] : x.vibes,
      regions: sp.get("region") ? [sp.get("region") as Region] : x.regions,
      month: sp.get("month") ? Number(sp.get("month")) : x.month,
    }));
    if (sp.get("view")) setView(sp.get("view") as View);
    if (sp.get("compare") === "seasons") setView("seasons");
  }, [sp]);

  const effective: Filters = useMemo(
    () => ({
      ...f,
      // our trip gives context to sorting; it only filters when asked to
      month: f.month,
      budget: within ? s.trip.budget : null,
    }),
    [f, within, s.trip.budget],
  );
  const ctxMonth = f.month ?? (useTrip ? tripMonth : null);
  const forYou = useForYou();
  const results = useMemo(() => {
    const list = search(effective);
    if (effective.sort === "fit" && useTrip && !effective.vibes.length && !effective.q) {
      // "For you": same engine as Home and the swipe deck, so all three agree
      const mine = new Map(forYou.picks.map((p) => [p.d.id, p]));
      return list
        .map((r) => ({ ...r, score: mine.get(r.d.id)?.score ?? r.score, parts: mine.get(r.d.id)?.parts }))
        .sort((a, b) => b.score - a.score);
    }
    if (effective.sort === "fit" && useTrip) {
      return list
        .map((r) => {
          const parts = fitParts(r.d, { ...effective, month: ctxMonth, budget: s.trip.budget });
          return { ...r, score: sumParts(parts), parts };
        })
        .sort((a, b) => b.score - a.score);
    }
    return list.map((r) => ({ ...r, parts: undefined as ScorePart[] | undefined }));
  }, [effective, useTrip, ctxMonth, s.trip.budget, forYou]);

  useEffect(() => setPage(1), [effective, useTrip]);
  const pages = Math.ceil(results.length / PER_PAGE);
  const shown = results.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const visa = useCoupleVisa(view === "grid" ? shown.map((r) => r.d) : []);

  const active =
    f.vibes.length + f.regions.length + (f.month ? 1 : 0) + (f.maxFlight ? 1 : 0) + (f.directOnly ? 1 : 0) + (f.scope !== "any" ? 1 : 0) + (within ? 1 : 0);
  const clear = () => {
    setF({ ...DEFAULT_FILTERS, nights: s.trip.nights, level: s.trip.level });
    setWithin(false);
    router.replace("/discover");
  };
  const toggleVibe = (v: Vibe) => setF((x) => ({ ...x, vibes: x.vibes.includes(v) ? x.vibes.filter((y) => y !== v) : [...x.vibes, v] }));

  const points: MapPoint[] = useMemo(
    () => results.map((r) => ({ id: r.d.id, lat: r.d.lat, lon: r.d.lon, label: dname(r.d, lang), tone: s.shortlist.includes(r.d.id) ? "clay" : (s.hearts[r.d.id]?.length ? "sage" : "muted") })),
    [results, s.shortlist, s.hearts, lang],
  );

  return (
    <div>
      {!active && !f.q && <Landing month={landMonth} setMonth={setLandMonth} />}

      <header id="browse" className={cx("mb-6 flex flex-wrap items-end justify-between gap-4 scroll-mt-20", !active && !f.q && "border-t border-line pt-10")}>
        <h1 className="display text-[30px] leading-tight md:text-[38px]">
          {!active && !f.q ? tr("Browse them all", "Les parcourir toutes") : tr("Explore", "Explorer")} <span className="num text-ink-3">{ALL.length}</span>
        </h1>
        <Segmented
          label={tr("View", "Affichage")}
          value={view}
          onChange={setView}
          options={[
            { value: "grid", label: tr("Cards", "Cartes"), icon: "grid" },
            { value: "map", label: tr("Map", "Carte"), icon: "map" },
            { value: "seasons", label: tr("Seasons", "Saisons"), icon: "sun" },
          ]}
        />
      </header>

      {/* search, trip context and filters */}
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="md:w-[340px]">
          <SearchInput value={f.q} onChange={(q) => setF((x) => ({ ...x, q }))} placeholder={tr("Country, island, activity…", "Pays, île, activité…")} />
        </div>
        <button
          onClick={() => setUseTrip(!useTrip)}
          aria-pressed={useTrip}
          className={cx("chip h-11 rounded-full px-4", useTrip && "!bg-sage-100 !text-sage-800 !shadow-none")}
          title={tr("Sort using our trip settings", "Trier selon notre voyage")}
        >
          <Icon name={useTrip ? "check" : "calendar"} size={15} />
          {tr("Our trip", "Notre voyage")}: {tripMonth ? MONTHS_LONG[lang][tripMonth - 1] : "—"} · {tr(`${s.trip.nights} nights`, `${s.trip.nights} nuits`)} · {fmtMoney(s.trip.budget, lang)}
        </button>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          <select className="field h-11 w-auto rounded-full pr-8 text-[13.5px]" value={f.sort} onChange={(e) => setF((x) => ({ ...x, sort: e.target.value as Filters["sort"] }))} aria-label={tr("Sort", "Trier")}>
            <option value="fit">{tr("For you", "Pour vous")}</option>
            <option value="cost">{tr("Lowest cost", "Le moins cher")}</option>
            <option value="flight">{tr("Shortest flight", "Le vol le plus court")}</option>
            <option value="name">{tr("A to Z", "De A à Z")}</option>
          </select>
          <button className="btn btn-secondary h-11 rounded-full" onClick={() => setSheet(true)}>
            <Icon name="sliders" size={16} />
            {tr("Filters", "Filtres")}
            {active > 0 && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[12px] text-ivory">{active}</span>}
          </button>
        </div>
      </div>

      <div className="scroll-x -mx-4 mb-6 flex gap-2 px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {VIBES.map((v) => (
          <button key={v} className="chip" aria-pressed={f.vibes.includes(v)} onClick={() => toggleVibe(v)}>
            {lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]}
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between text-[13.5px] text-ink-3">
        <span className="num" aria-live="polite">
          {tr(`${results.length} destinations`, `${results.length} destinations`)}
          {f.month && ` · ${tr("good in", "bien en")} ${MONTHS_LONG[lang][f.month - 1]}`}
        </span>
        {active > 0 && (
          <button className="font-semibold text-sage-700 hover:underline" onClick={clear}>
            {tr("Clear filters", "Effacer les filtres")}
          </button>
        )}
      </div>

      {visa.missingNationality.length > 0 && view === "grid" && (
        <Link href="/account#travellers" className="mb-5 flex items-center gap-3 rounded-[var(--radius-md)] bg-ochre-50 px-4 py-3 text-[14px] text-[#5d4310]">
          <Icon name="passport" />
          <span className="flex-1">
            {tr("Add both nationalities to see visa needs on every card.", "Ajoutez vos deux nationalités pour voir les visas sur chaque fiche.")}
          </span>
          <Icon name="arrowRight" size={16} />
        </Link>
      )}

      {!results.length ? (
        <Empty
          icon="compass"
          title={tr("Nothing matches all of that", "Rien ne correspond à tout ça")}
          body={tr("Try removing a filter: the perfect place might be one mood away.", "Retirez un filtre : l'endroit parfait est peut-être à une envie près.")}
          action={
            <button className="btn btn-primary" onClick={clear}>
              {tr("Clear filters", "Effacer les filtres")}
            </button>
          }
        />
      ) : view === "grid" ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((r, i) => (
              <div key={r.d.id} style={{ animation: `fade-up 400ms ${Math.min(i, 8) * 40}ms both` }}>
                <DestinationCard d={r.d} visa={visa.get(r.d)} month={ctxMonth} priority={i < 3} score={r.parts ? { score: r.score, parts: r.parts } : undefined} />
              </div>
            ))}
          </div>
          <Pagination
            page={page}
            pages={pages}
            onChange={(p) => {
              setPage(p);
              document.getElementById("browse")?.scrollIntoView({ behavior: "smooth" });
            }}
            label={(p, n) => tr(`Page ${p} of ${n}`, `Page ${p} sur ${n}`)}
          />
        </>
      ) : view === "map" ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <MapView points={points} className="h-[62svh] min-h-[420px]" onSelect={setSelected} selected={selected} />
          <div className="max-h-[62svh] overflow-y-auto">
            {selected && BY_ID[selected] ? (
              <DestinationCard d={BY_ID[selected]} month={ctxMonth} />
            ) : (
              <div className="card p-5 text-[14px] text-ink-3">
                <p className="mb-3 font-semibold text-ink">{tr("Tap a pin to preview it.", "Touchez un point pour l'aperçu.")}</p>
                <p className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-clay-500" /> {tr("Shortlisted", "Sélectionné")}</p>
                <p className="mt-1.5 flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-sage-600" /> {tr("Hearted", "Aimé")}</p>
                <p className="mt-1.5 flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-ink-3" /> {tr("Not yet", "Pas encore")}</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <SeasonsTable ids={results.map((r) => r.d.id)} highlight={ctxMonth} />
      )}

      <FiltersSheet open={sheet} onClose={() => setSheet(false)} f={f} setF={setF} within={within} setWithin={setWithin} count={results.length} onClear={clear} />
    </div>
  );
}

function FiltersSheet({
  open, onClose, f, setF, within, setWithin, count, onClear,
}: {
  open: boolean; onClose: () => void; f: Filters; setF: (fn: (x: Filters) => Filters) => void; within: boolean; setWithin: (v: boolean) => void; count: number; onClear: () => void;
}) {
  const { tr, lang } = useT();
  const { s } = useStore();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr("Filters", "Filtres")}
      subtitle={tr("Narrow it down. Nothing is ever hidden for good.", "Affinez. Rien n'est jamais masqué pour de bon.")}
      footer={
        <div className="flex items-center gap-3">
          <button className="btn btn-ghost" onClick={onClear}>{tr("Clear all", "Tout effacer")}</button>
          <div className="flex-1" />
          <button className="btn btn-primary btn-lg" onClick={onClose}>
            {tr(`Show ${count}`, `Voir ${count}`)}
          </button>
        </div>
      }
    >
      <div className="space-y-7">
        <section>
          <p className="label">{tr("Where", "Où")}</p>
          <Segmented
            full
            label={tr("Where", "Où")}
            value={f.scope}
            onChange={(v) => setF((x) => ({ ...x, scope: v }))}
            options={[
              { value: "any", label: tr("Anywhere", "Partout") },
              { value: "europe", label: tr("Europe", "Europe") },
              { value: "world", label: tr("Further", "Plus loin") },
            ]}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {REGIONS.map((r) => (
              <button key={r} className="chip" aria-pressed={f.regions.includes(r)} onClick={() => setF((x) => ({ ...x, regions: x.regions.includes(r) ? x.regions.filter((y) => y !== r) : [...x.regions, r] }))}>
                {lang === "fr" ? REGION_FR[r] : r}
              </button>
            ))}
          </div>
        </section>
        <section>
          <p className="label">{tr("Good weather in", "Beau temps en")}</p>
          <div className="grid grid-cols-6 gap-1.5">
            {MONTHS[lang].map((m, i) => (
              <button key={m} className={cx("chip justify-center px-0 capitalize")} aria-pressed={f.month === i + 1} onClick={() => setF((x) => ({ ...x, month: x.month === i + 1 ? null : i + 1 }))}>
                {m}
              </button>
            ))}
          </div>
        </section>
        <section className="space-y-6">
          <Range label={tr("Trip length", "Durée")} min={4} max={28} value={f.nights} onChange={(v) => setF((x) => ({ ...x, nights: v }))} format={(v) => tr(`${v} nights`, `${v} nuits`)} />
          <div>
            <p className="label">{tr("Comfort level for estimates", "Confort pour les estimations")}</p>
            <Segmented full label="Level" value={f.level} onChange={(v) => setF((x) => ({ ...x, level: v }))} options={(["budget", "mid", "luxury"] as const).map((l) => ({ value: l, label: LEVEL_LABEL[l][lang] }))} />
          </div>
          <Toggle checked={within} onChange={setWithin} label={tr(`Only within our ${fmtMoney(s.trip.budget, lang)}`, `Seulement dans nos ${fmtMoney(s.trip.budget, lang)}`)} hint={tr("At the smart level, flights included. Change the budget in the account center.", "Au niveau malin, vols compris. Le budget se change dans le centre du compte.")} />
        </section>
        <section className="space-y-4">
          <Range
            label={tr("Max door-to-door travel", "Trajet maximum porte à porte")}
            min={2}
            max={26}
            value={f.maxFlight ?? 26}
            onChange={(v) => setF((x) => ({ ...x, maxFlight: v >= 26 ? null : v }))}
            format={(v) => (v >= 26 ? tr("Any", "Peu importe") : hoursLabel(v))}
          />
          <Toggle checked={f.directOnly} onChange={(v) => setF((x) => ({ ...x, directOnly: v }))} label={tr("Direct flight from Paris", "Vol direct depuis Paris")} />
        </section>
      </div>
    </Sheet>
  );
}

function SeasonsTable({ ids, highlight }: { ids: string[]; highlight: number | null }) {
  const { tr, lang } = useT();
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-[13px]">
        <thead>
          <tr className="text-ink-3">
            <th className="sticky left-0 z-10 bg-white px-4 py-3 text-left font-semibold">{tr("Destination", "Destination")}</th>
            {MONTHS[lang].map((m, i) => (
              <th key={m} className={cx("px-1 py-3 text-center font-semibold capitalize", highlight === i + 1 && "text-ink")}>
                {m}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => {
            const d = BY_ID[id];
            return (
              <tr key={id} className="border-t border-line hover:bg-ivory">
                <td className="sticky left-0 z-10 bg-white px-4 py-2">
                  <Link href={`/destinations/${id}`} className="font-medium hover:underline">
                    {flag(d.countryCode)} {dname(d, lang)}
                  </Link>
                  <span className="ml-2 text-[11.5px] text-ink-3">{signals(d).includes("direct") ? tr("direct", "direct") : ""}</span>
                </td>
                {Array.from({ length: 12 }, (_, i) => {
                  const r = monthRating(d, i + 1);
                  return (
                    <td key={i} className={cx("px-0.5 py-1.5", highlight === i + 1 && "bg-sage-50")}>
                      <span
                        title={r}
                        className={cx("mx-auto block h-6 rounded-md", r === "great" ? "bg-sage-500" : r === "fine" ? "bg-sage-200" : "bg-linen")}
                      />
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex gap-5 border-t border-line px-4 py-3 text-[12px] text-ink-3">
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-sage-500" /> {tr("Ideal", "Idéal")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-sage-200" /> {tr("Fine", "Correct")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-linen" /> {tr("Off-season", "Hors saison")}</span>
      </div>
    </div>
  );
}
