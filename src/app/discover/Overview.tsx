"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { BY_ID } from "@/data/destinations";
import { dname, hoursLabel, monthRating, estimateTotal } from "@/lib/logic";
import { MONTHS, MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { monthClimate } from "@/lib/live";
import { cx } from "@/components/ui";
import { VISA_SHORT, type VisaLevel } from "@/components/Visa";
import { ExploreMap } from "@/components/ExploreMap";
import { COLORS, useExploreRows, type Row } from "./Workspace";
import { LEVEL_COLOR, MonthBar, Thumb, usePins, useArcLabel } from "./Sections";
import { sectionHref } from "./nav";
import { BudgetBuilder, Duel, RevealCompare, SeasonGlobe, TripMixer } from "./Playground";
import { DataStrip, SearchHero } from "./Home";
import { SourceTag } from "./SourceTag";

/** A dashboard card: title, one line of context, a body and a link to the full section. */
function Widget({ title, sub, href, cta, children, className, bare, src }: { title: string; sub?: string; href?: string; cta?: string; children: ReactNode; className?: string; bare?: boolean; src?: ReactNode }) {
  return (
    <section className={cx("flex min-w-0 flex-col rounded-[18px] border border-line bg-white", !bare && "p-5", className)}>
      <div className={cx("flex items-start justify-between gap-3", bare && "px-5 pt-4")}>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold">{title}</h2>
          {sub && <p className="mt-0.5 text-[14px] text-ink-3">{sub}</p>}
        </div>
        {href && cta && (
          <Link href={href} scroll={false} className="shrink-0 text-[14px] font-semibold text-clay-600 hover:underline">
            {cta} →
          </Link>
        )}
      </div>
      <div className={cx("min-h-0 flex-1", !bare ? "mt-4" : "flex flex-col")}>{children}</div>
      {src && <div className={cx("mt-3", bare && "px-5 pb-3")}>{src}</div>}
    </section>
  );
}

export function Overview({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const router = useRouter();
  const { rows } = useExploreRows([month]);
  const [hover, setHover] = useState<string | null>(null);
  const pins = usePins(rows, "fit");
  const arcLabel = useArcLabel(rows);
  const good = useMemo(() => rows.filter((r) => r.rating !== "avoid"), [rows]);
  const best = useMemo(() => [...good].sort((a, b) => b.score - a.score || a.hours - b.hours).slice(0, 4), [good]);
  const M = MONTHS_LONG[lang][month - 1];
  const link = (id: Parameters<typeof sectionHref>[0], extra?: Record<string, string>) => sectionHref(id, month, extra);
  const inspo = (s.inspo ?? []).filter((x) => !x.deleted);

  return (
    <div className="space-y-16">
      <SearchHero month={month} />
      <BuildStrip />
      <SeasonGlobe month={month} />
      <Catalogue rows={rows} month={month} />
      <TripMixer month={month} />

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="display text-[28px] leading-tight md:text-[34px]">{tr("Your questions, answered", "Vos questions, en un coup d'œil")}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap text-[14px] text-ink-3">{tr("Trip month", "Mois du voyage")}</span>
            <MonthBar month={month} compact />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Widget bare title={tr("How far is it from Paris?", "C'est loin de Paris ?")} sub={tr(`${good.filter((r) => r.hours <= 3).length} places under 3 h · ${good.filter((r) => r.d.direct).length} direct`, `${good.filter((r) => r.hours <= 3).length} lieux à moins de 3 h · ${good.filter((r) => r.d.direct).length} en direct`)} href={link("map")} cta={tr("Open the map", "Ouvrir la carte")} className="overflow-hidden" src={<SourceTag k="map" />}>
            <div className="relative mt-3 h-[260px] flex-1">
              <ExploreMap
                pins={pins}
                hover={hover}
                selected={null}
                arcLabel={arcLabel}
                onHover={setHover}
                onSelect={(id) => router.push(`/destinations/${id}`)}
                fitKey={`ov:${month}`}
                ringLabel={(km) => `${km.toLocaleString(lang)} km`}
                className="h-full w-full"
              />
            </div>
          </Widget>
          <WhenWidget rows={rows} month={month} href={link("when")} />
          <BudgetWidget rows={rows} href={link("budget")} />
          <EntryWidget rows={good} href={link("entry")} />
          <CompareWidget rows={rows} best={best} month={month} />
          <Widget title={tr("Videos, reels and reviews", "Vidéos, réels et avis")} sub={tr(`${inspo.length} saved on your wall`, `${inspo.length} sur votre mur`)} href={link("inspiration")} cta={tr("Open the wall", "Ouvrir le mur")}>
            <div className="grid grid-cols-3 gap-2">
              {[
                ["TikTok", "#1f211c"],
                ["Instagram", "#a4532f"],
                ["YouTube", "#c2643c"],
                ["Pinterest", "#8c3b3b"],
                ["Google Maps", "#4f6b3a"],
                ["Tripadvisor", "#5e6d7a"],
              ].map(([n, c]) => (
                <span key={n} className="grid h-14 place-items-center rounded-[10px] text-[13.5px] font-semibold text-white" style={{ background: c }}>
                  {n}
                </span>
              ))}
            </div>
          </Widget>
        </div>
      </section>

      <Duel month={month} />
      <RevealCompare month={month} />
      <BudgetBuilder month={month} />
      <DataStrip />
    </div>
  );
}

/** The catalogue comes first: kinds of trip, each opening the full list already filtered. */
function Catalogue({ rows, month }: { rows: Row[]; month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const ok = (r: Row) => r.rating !== "avoid";
  const v = (r: Row, k: string, n: number) => ((r.d.vibes as Record<string, number | undefined>)[k] ?? 0) >= n;
  const cols = [
    { t: tr("Under four hours from Paris", "À moins de quatre heures de Paris"), note: tr("Direct flights", "Vols directs"), list: rows.filter((r) => ok(r) && r.d.direct && r.hours <= 4), q: { h: "4", direct: "1" } },
    { t: tr("Lagoons and overwater", "Lagons et pilotis"), note: tr("The postcard honeymoon", "La lune de miel carte postale"), list: rows.filter((r) => v(r, "beach", 5) && v(r, "romance", 4) && !r.d.europe), q: { v: "beach,romance" } },
    { t: tr("Safari, then a beach", "Safari, puis la plage"), note: tr("Wild animals, then nothing", "La faune, puis rien"), list: rows.filter((r) => v(r, "wildlife", 4) && v(r, "beach", 3) && !r.d.europe && r.d.region !== "Nordics"), q: { v: "wildlife,beach" } },
    { t: tr("No visa for either of you", "Aucun visa pour vous deux"), note: tr("From your passports", "D'après vos passeports"), list: rows.filter((r) => ok(r) && r.visa?.level === "easy"), q: { visa: "1" } },
    { t: tr("Food and wine", "Gastronomie et vin"), note: tr("Long lunches", "Longs déjeuners"), list: rows.filter((r) => ok(r) && v(r, "food", 4)), q: { v: "food" } },
  ];
  const more = [
    { t: tr("Mountains and lakes", "Montagnes et lacs"), q: { v: "mountain" } },
    { t: tr("City and culture", "Ville et culture"), q: { v: "city,culture" } },
    { t: tr("Adventure", "Aventure"), q: { v: "adventure" } },
    { t: tr("Spa and wellness", "Spa et bien-être"), q: { v: "wellness" } },
    { t: tr("End of the world", "Bout du monde"), q: { v: "remote" } },
    { t: tr("Well under budget", "Bien sous le budget"), q: { b: `0,${Math.round(s.trip.budget * 0.7)}` } },
  ];
  const used = new Set<string>();
  const cover = (list: Row[]) => {
    const r = [...list].sort((a, b) => b.score - a.score).find((x) => !used.has(x.d.id)) ?? list[0];
    if (r) used.add(r.d.id);
    return r;
  };
  const tiles = cols.filter((c) => c.list.length >= 3).map((c) => ({ ...c, top: cover(c.list) }));
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold tracking-[.08em] text-ink-3 uppercase">{tr("The catalogue", "Le catalogue")}</p>
          <h2 className="display mt-1 text-[34px] leading-[1.05] md:text-[44px]">{tr("Start from a kind of trip", "Partez d'un type de voyage")}</h2>
        </div>
        <Link href={sectionHref("places", month)} className="text-[14.5px] font-semibold text-clay-600 hover:underline">
          {tr(`Browse all ${rows.length} places →`, `Parcourir les ${rows.length} lieux →`)}
        </Link>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 xl:grid-rows-2">
        {tiles.map((c, i) => (
          <Link
            key={c.t}
            href={sectionHref("places", month, c.q as unknown as Record<string, string>)}
            className={cx("group relative block overflow-hidden rounded-[20px]", i === 0 ? "h-[300px] md:col-span-2 xl:row-span-2 xl:h-[432px]" : "h-[210px]")}
          >
            {c.top && <Thumb d={c.top.d} className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-[1.04]" />}
            <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
            <span className="absolute right-5 bottom-4 left-5 text-white">
              <span className="block text-[13.5px] font-semibold opacity-90">
                {c.list.length} {tr("places", "lieux")} · {c.note}
              </span>
              <span className={cx("display block leading-[1.05]", i === 0 ? "text-[34px]" : "text-[22px]")}>{c.t}</span>
              {i === 0 && (
                <span className="mt-2 block text-[14.5px] opacity-90">
                  {c.list
                    .slice(0, 6)
                    .map((r) => dname(r.d, lang))
                    .join(", ")}
                  …
                </span>
              )}
            </span>
          </Link>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {more.map((m) => (
          <Link key={m.t} href={sectionHref("places", month, m.q as unknown as Record<string, string>)} className="chip">
            {m.t}
          </Link>
        ))}
      </div>
    </section>
  );
}

function EntryWidget({ rows, href }: { rows: Row[]; href: string }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const levels: VisaLevel[] = ["easy", "online", "arrival", "hard", "unknown"];
  const counts = levels.map((lv) => ({ lv, n: rows.filter((r) => (r.visa?.level ?? "unknown") === lv).length })).filter((x) => x.n);
  const names = s.travellers.map((t) => t.name).join(" & ");
  return (
    <Widget title={tr("What papers do we each need?", "Quels papiers pour chacun ?")} sub={names} href={href} cta={tr("Details", "Détails")} src={<SourceTag k="visa" />}>
      <div className="flex h-3 overflow-hidden rounded-full" aria-hidden>
        {counts.map((c) => (
          <div key={c.lv} style={{ flex: c.n, background: LEVEL_COLOR[c.lv] }} />
        ))}
      </div>
      <ul className="mt-4 space-y-2 text-[15px]">
        {counts.map((c) => (
          <li key={c.lv} className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLOR[c.lv] }} />
              {c.lv === "easy" ? tr("No visa for either", "Aucun visa pour vous deux") : VISA_SHORT[c.lv][lang]}
            </span>
            <span className="num font-semibold">{c.n}</span>
          </li>
        ))}
      </ul>
    </Widget>
  );
}

const HEAT = { great: "#4f6b3a", fine: "#b7c59f", avoid: "#ece6da" } as const;

function WhenWidget({ rows, month, href }: { rows: Row[]; month: number; href: string }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const list = (s.shortlist.length ? s.shortlist.map((id) => BY_ID[id]).filter(Boolean) : [...rows].sort((a, b) => b.score - a.score).map((r) => r.d)).slice(0, 5);
  return (
    <Widget title={tr(`Is it a good month there?`, `Est-ce la bonne saison ?`)} sub={s.shortlist.length ? tr("Your shortlist", "Votre sélection") : tr("Top picks", "Meilleurs choix")} href={href} cta={tr("All places", "Tous")} src={<SourceTag k="climate" />}>
      <div className="grid grid-cols-[minmax(0,92px)_repeat(12,minmax(0,1fr))] items-center gap-[3px] text-[13px]">
        <span />
        {MONTHS[lang].map((m, i) => (
          <span key={i} className={cx("text-center capitalize", i + 1 === month ? "font-bold text-ink" : "text-ink-3")}>
            {m.slice(0, 1)}
          </span>
        ))}
        {list.map((d) => (
          <Row12 key={d.id} name={dname(d, lang)} cells={Array.from({ length: 12 }, (_, i) => ({ r: monthRating(d, i + 1), hi: monthClimate(d, i + 1)?.hi }))} month={month} />
        ))}
      </div>
      <div className="mt-3 flex gap-3 text-[13px] text-ink-3">
        {(["great", "fine", "avoid"] as const).map((k) => (
          <span key={k} className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: HEAT[k] }} />
            {k === "great" ? tr("Ideal", "Idéal") : k === "fine" ? tr("Fine", "Correct") : tr("Avoid", "À éviter")}
          </span>
        ))}
      </div>
    </Widget>
  );
}

function Row12({ name, cells, month }: { name: string; cells: { r: "great" | "fine" | "avoid"; hi?: number }[]; month: number }) {
  return (
    <>
      <span className="truncate pr-1 text-[13.5px]">{name}</span>
      {cells.map((c, i) => (
        <span key={i} title={c.hi != null ? `${Math.round(c.hi)}°` : undefined} className={cx("h-4 rounded-[4px]", i + 1 === month && "ring-2 ring-ink ring-offset-1")} style={{ background: HEAT[c.r] }} />
      ))}
    </>
  );
}

function BudgetWidget({ rows, href }: { rows: Row[]; href: string }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const max = 17000;
  const bins = Array.from({ length: 9 }, (_, i) => rows.filter((r) => r.total >= i * 2000 && r.total < (i + 1) * 2000).length);
  const top = Math.max(...bins, 1);
  const fit = rows.filter((r) => r.total <= s.trip.budget && r.rating !== "avoid").length;
  return (
    <Widget title={tr(`What does ${fmtMoney(s.trip.budget, "en")} buy?`, `Que permet ${fmtMoney(s.trip.budget, "fr")} ?`)} sub={tr(`For two, ${s.trip.nights} nights, flights included`, `À deux, ${s.trip.nights} nuits, vols compris`)} href={href} cta={tr("Explore", "Explorer")} src={<SourceTag k="prices" />}>
      <div className="relative flex h-24 items-end gap-1" aria-hidden>
        {bins.map((n, i) => (
          <div key={i} className="flex-1 rounded-t-[4px]" style={{ height: `${(n / top) * 100}%`, minHeight: n ? 3 : 0, background: (i + 1) * 2000 <= s.trip.budget ? COLORS.great : "#d6d0c2" }} />
        ))}
        <span className="absolute top-0 bottom-0 border-l-2 border-dashed border-clay-500" style={{ left: `${Math.min(100, (s.trip.budget / 18000) * 100)}%` }} />
      </div>
      <div className="num mt-1.5 flex justify-between text-[13px] text-ink-3">
        <span>0 €</span>
        <span>{fmtMoney(max, lang)}</span>
      </div>
      <p className="mt-3 text-[15px]">
        <b className="num">{fit}</b> {tr("in season and in budget", "de saison et dans le budget")}
      </p>
    </Widget>
  );
}

function CompareWidget({ rows, best, month }: { rows: Row[]; best: Row[]; month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const ids = s.shortlist.length >= 2 ? s.shortlist.slice(0, 2) : best.slice(0, 2).map((r) => r.d.id);
  const [a, b] = ids.map((id) => rows.find((r) => r.d.id === id)).filter(Boolean) as Row[];
  if (!a || !b) return null;
  const lines: { k: string; va: string; vb: string; win: 0 | 1 | null }[] = [
    { k: MONTHS_LONG[lang][month - 1], va: a.hi != null ? `${a.hi}°` : "—", vb: b.hi != null ? `${b.hi}°` : "—", win: a.rating === b.rating ? null : a.rating === "great" ? 0 : b.rating === "great" ? 1 : null },
    { k: tr("Flight", "Vol"), va: hoursLabel(a.hours), vb: hoursLabel(b.hours), win: a.hours === b.hours ? null : a.hours < b.hours ? 0 : 1 },
    { k: tr("For two", "À deux"), va: fmtMoney(a.total, lang), vb: fmtMoney(b.total, lang), win: a.total === b.total ? null : a.total < b.total ? 0 : 1 },
    { k: tr("Fit", "Score"), va: `${a.score}%`, vb: `${b.score}%`, win: a.score === b.score ? null : a.score > b.score ? 0 : 1 },
    { k: tr("Entry", "Entrée"), va: a.visa ? VISA_SHORT[a.visa.level][lang] : "—", vb: b.visa ? VISA_SHORT[b.visa.level][lang] : "—", win: null },
  ];
  return (
    <Widget title={`${dname(a.d, lang)} ${tr("or", "ou")} ${dname(b.d, lang)} ?`} src={<SourceTag k={["climate", "prices"]} />} href={sectionHref("compare", month, { c: ids.join(",") })} cta={tr("Compare more", "Comparer plus")}>
      <div className="grid grid-cols-2 gap-2">
        <Thumb d={a.d} className="h-20 rounded-[10px]" />
        <Thumb d={b.d} className="h-20 rounded-[10px]" />
      </div>
      <dl className="mt-3 space-y-1.5 text-[14px]">
        {lines.map((l) => (
          <div key={l.k} className="grid grid-cols-[1fr_76px_1fr] items-center gap-1">
            <dd className={cx("num truncate text-right", l.win === 0 && "font-bold text-sage-700")}>{l.va}</dd>
            <dt className="text-center text-[13px] text-ink-3">{l.k}</dt>
            <dd className={cx("num truncate", l.win === 1 && "font-bold text-sage-700")}>{l.vb}</dd>
          </div>
        ))}
      </dl>
    </Widget>
  );
}


/** The way into the trip builder from the dashboard: their own trips, or a fresh one. */
function BuildStrip() {
  const { tr, lang } = useT();
  const { s } = useStore();
  const trips = Object.values(s.trips ?? {}).sort((a, b) => (b.at > a.at ? 1 : -1)).slice(0, 4);
  return (
    <section className="-mt-8 flex flex-wrap items-center gap-3 rounded-[22px] bg-ink p-4 text-ivory md:p-5">
      <div className="min-w-[220px] flex-1">
        <p className="display text-[22px] leading-tight">{tr("Your own combination", "Votre propre combinaison")}</p>
        <p className="text-[15px] text-ivory/70">{tr("Any city, island or region, alone or together: Beijing, or Beijing + Shanghai + Kyoto.", "N'importe quelle ville, île ou région, seule ou combinée : Pékin, ou Pékin + Shanghai + Kyoto.")}</p>
      </div>
      {trips.map((t) => (
        <Link key={t.id} href={`/discover?t=${t.id}`} className="rounded-full bg-white/10 px-3.5 py-2 text-[15px] font-semibold hover:bg-white/20">
          {t.name || t.stops.map((x) => x.snap.name[lang]).join(" · ")}
        </Link>
      ))}
      <Link href="/discover?s=build" className="btn bg-clay-500 text-white hover:bg-clay-600">
        <Icon name="plus" size={16} /> {tr("Build a trip", "Composer un voyage")}
      </Link>
    </section>
  );
}
