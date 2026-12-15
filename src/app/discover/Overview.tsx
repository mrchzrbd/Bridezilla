"use client";

import Link from "next/link";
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
import { ColorSwitch, LEVEL_COLOR, MonthBar, Thumb, usePins, useArcLabel, type ColorBy } from "./Sections";
import { sectionHref } from "./nav";

/** A dashboard card: title, one line of context, a body and a link to the full section. */
function Widget({ title, sub, href, cta, children, className, bare }: { title: string; sub?: string; href?: string; cta?: string; children: ReactNode; className?: string; bare?: boolean }) {
  return (
    <section className={cx("flex min-w-0 flex-col rounded-[18px] border border-line bg-white", !bare && "p-5", className)}>
      <div className={cx("flex items-start justify-between gap-3", bare && "px-5 pt-4")}>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {sub && <p className="mt-0.5 text-[12.5px] text-ink-3">{sub}</p>}
        </div>
        {href && cta && (
          <Link href={href} scroll={false} className="shrink-0 text-[12.5px] font-semibold text-clay-600 hover:underline">
            {cta} →
          </Link>
        )}
      </div>
      <div className={cx("min-h-0 flex-1", !bare ? "mt-4" : "flex flex-col")}>{children}</div>
    </section>
  );
}

export function Overview({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { rows } = useExploreRows([month]);
  const router = useRouter();
  const [by, setBy] = useState<ColorBy>("fit");
  const [hover, setHover] = useState<string | null>(null);
  const pins = usePins(rows, by);
  const arcLabel = useArcLabel(rows);
  const good = useMemo(() => rows.filter((r) => r.rating !== "avoid"), [rows]);
  const best = useMemo(() => [...good].sort((a, b) => b.score - a.score || a.hours - b.hours).slice(0, 5), [good]);
  const M = MONTHS_LONG[lang][month - 1];
  const link = (id: Parameters<typeof sectionHref>[0], extra?: Record<string, string>) => sectionHref(id, month, extra);

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[34px] leading-[1.05] md:text-[44px]">{tr("Where should you go?", "Où partir ?")}</h1>
          <p className="mt-2 text-[14px] text-ink-3">
            <span className="num font-semibold text-ink">{good.length}</span> {tr(`of ${rows.length} places are good in ${M}.`, `lieux sur ${rows.length} sont bien en ${M}.`)}{" "}
            {tr("Every card below follows the month you pick.", "Chaque carte suit le mois choisi.")}
          </p>
        </div>
        <MonthBar month={month} compact />
      </header>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* map */}
        <Widget
          bare
          title={tr("Map from Paris", "Carte depuis Paris")}
          sub={tr("Rings every few thousand km. Hover a pin or a place for its flight line.", "Cercles tous les quelques milliers de km. Survolez un point ou un lieu pour sa ligne de vol.")}
          href={link("map")}
          cta={tr("Full map", "Carte entière")}
          className="overflow-hidden md:col-span-2 xl:row-span-2"
        >
          <div className="relative mt-3 min-h-[380px] flex-1 xl:min-h-[460px]">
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
              overlay={
                <div className="absolute top-3 left-3 z-10">
                  <ColorSwitch value={by} onChange={setBy} />
                </div>
              }
            />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-3 text-[12.5px] text-ink-3">
            <span>
              {tr("Under 3 h", "Moins de 3 h")} <b className="num text-ink">{good.filter((r) => r.hours <= 3).length}</b>
            </span>
            <span>
              {tr("3 to 8 h", "3 à 8 h")} <b className="num text-ink">{good.filter((r) => r.hours > 3 && r.hours <= 8).length}</b>
            </span>
            <span>
              {tr("Long haul", "Long-courrier")} <b className="num text-ink">{good.filter((r) => r.hours > 8).length}</b>
            </span>
            <span>
              {tr("Direct from Paris", "Direct de Paris")} <b className="num text-ink">{good.filter((r) => r.d.direct).length}</b>
            </span>
          </div>
        </Widget>

        {/* best for you */}
        <Widget title={tr(`Best for you in ${M}`, `Le mieux pour vous en ${M}`)} sub={tr("Weather, budget and your moods", "Météo, budget et vos envies")} href={link("places", { m: String(month) })} cta={tr(`All ${good.length}`, `Les ${good.length}`)}>
          <ol className="space-y-1">
            {best.map((r, i) => (
              <li key={r.d.id}>
                <Link
                  href={`/destinations/${r.d.id}`}
                  onMouseEnter={() => setHover(r.d.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(r.d.id)}
                  className={cx("flex items-center gap-3 rounded-[12px] p-1.5 transition-colors", hover === r.d.id ? "bg-linen" : "hover:bg-linen")}
                >
                  <span className="num w-4 text-center text-[12px] text-ink-3">{i + 1}</span>
                  <Thumb d={r.d} className="h-11 w-11 shrink-0 rounded-[10px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{dname(r.d, lang)}</span>
                    <span className="num block truncate text-[12px] text-ink-3">
                      {r.hi != null ? `${r.hi}° · ` : ""}
                      {fmtMoney(r.total, lang)} · {hoursLabel(r.hours)}
                    </span>
                  </span>
                  <span className="num text-[13px] font-bold" style={{ color: COLORS.great }}>
                    {r.score}%
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Widget>

        {/* entry */}
        <EntryWidget rows={good} href={link("entry")} />

        {/* when to go */}
        <WhenWidget rows={rows} month={month} href={link("when")} />

        {/* budget */}
        <BudgetWidget rows={rows} href={link("budget")} />

        {/* compare */}
        <CompareWidget rows={rows} best={best} month={month} />

        {/* collections */}
        <CollectionsWidget month={month} />
      </div>
    </div>
  );
}

function EntryWidget({ rows, href }: { rows: Row[]; href: string }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const levels: VisaLevel[] = ["easy", "online", "arrival", "hard", "unknown"];
  const counts = levels.map((lv) => ({ lv, n: rows.filter((r) => (r.visa?.level ?? "unknown") === lv).length })).filter((x) => x.n);
  const names = s.travellers.map((t) => t.name).join(" & ");
  return (
    <Widget title={tr("Entry for both of you", "Entrée pour vous deux")} sub={names} href={href} cta={tr("Details", "Détails")}>
      <div className="flex h-3 overflow-hidden rounded-full" aria-hidden>
        {counts.map((c) => (
          <div key={c.lv} style={{ flex: c.n, background: LEVEL_COLOR[c.lv] }} />
        ))}
      </div>
      <ul className="mt-4 space-y-2 text-[13.5px]">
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
      <p className="mt-3 text-[11.5px] text-ink-3">{tr("Places in season, worst case of the two passports.", "Lieux de saison, le cas le plus contraignant des deux passeports.")}</p>
    </Widget>
  );
}

const HEAT = { great: "#4f6b3a", fine: "#b7c59f", avoid: "#ece6da" } as const;

function WhenWidget({ rows, month, href }: { rows: Row[]; month: number; href: string }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const list = (s.shortlist.length ? s.shortlist.map((id) => BY_ID[id]).filter(Boolean) : [...rows].sort((a, b) => b.score - a.score).map((r) => r.d)).slice(0, 5);
  return (
    <Widget title={tr("When to go", "Quand partir")} sub={s.shortlist.length ? tr("Your shortlist, month by month", "Votre sélection, mois par mois") : tr("Top picks, month by month", "Meilleurs choix, mois par mois")} href={href} cta={tr("All places", "Tous")}>
      <div className="grid grid-cols-[minmax(0,92px)_repeat(12,minmax(0,1fr))] items-center gap-[3px] text-[11px]">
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
      <div className="mt-3 flex gap-3 text-[11.5px] text-ink-3">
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
      <span className="truncate pr-1 text-[12px]">{name}</span>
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
    <Widget title={tr(`Budget for two, ${s.trip.nights} nights`, `Budget à deux, ${s.trip.nights} nuits`)} sub={tr(`Your budget: ${fmtMoney(s.trip.budget, "en")}`, `Votre budget : ${fmtMoney(s.trip.budget, "fr")}`)} href={href} cta={tr("Explore", "Explorer")}>
      <div className="relative flex h-24 items-end gap-1" aria-hidden>
        {bins.map((n, i) => (
          <div key={i} className="flex-1 rounded-t-[4px]" style={{ height: `${(n / top) * 100}%`, minHeight: n ? 3 : 0, background: (i + 1) * 2000 <= s.trip.budget ? COLORS.great : "#d6d0c2" }} />
        ))}
        <span className="absolute top-0 bottom-0 border-l-2 border-dashed border-clay-500" style={{ left: `${Math.min(100, (s.trip.budget / 18000) * 100)}%` }} />
      </div>
      <div className="num mt-1.5 flex justify-between text-[11.5px] text-ink-3">
        <span>0 €</span>
        <span>{fmtMoney(max, lang)}</span>
      </div>
      <p className="mt-3 text-[13.5px]">
        <b className="num">{fit}</b> {tr("places in season fit your budget", "lieux de saison entrent dans votre budget")}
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
    <Widget title={tr("Head to head", "Face à face")} sub={`${dname(a.d, lang)} · ${dname(b.d, lang)}`} href={sectionHref("compare", month, { c: ids.join(",") })} cta={tr("Compare more", "Comparer plus")}>
      <div className="grid grid-cols-2 gap-2">
        <Thumb d={a.d} className="h-20 rounded-[10px]" />
        <Thumb d={b.d} className="h-20 rounded-[10px]" />
      </div>
      <dl className="mt-3 space-y-1.5 text-[12.5px]">
        {lines.map((l) => (
          <div key={l.k} className="grid grid-cols-[1fr_76px_1fr] items-center gap-1">
            <dd className={cx("num truncate text-right", l.win === 0 && "font-bold text-sage-700")}>{l.va}</dd>
            <dt className="text-center text-[11px] text-ink-3">{l.k}</dt>
            <dd className={cx("num truncate", l.win === 1 && "font-bold text-sage-700")}>{l.vb}</dd>
          </div>
        ))}
      </dl>
    </Widget>
  );
}

function CollectionsWidget({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { rows } = useExploreRows([month]);
  const ok = (r: Row) => r.rating !== "avoid";
  const cols = [
    { t: tr("Direct, under 4 hours", "Direct, moins de 4 h"), list: rows.filter((r) => ok(r) && r.d.direct && r.hours <= 4) },
    { t: tr("No visa for either of you", "Aucun visa pour vous deux"), list: rows.filter((r) => ok(r) && r.visa?.level === "easy") },
    { t: tr("Lagoons and overwater", "Lagons et pilotis"), list: rows.filter((r) => (r.d.vibes.beach ?? 0) >= 5 && (r.d.vibes.romance ?? 0) >= 4 && !r.d.europe) },
    { t: tr("Wild animals, then a beach", "Faune sauvage, puis la plage"), list: rows.filter((r) => (r.d.vibes.wildlife ?? 0) >= 4 && (r.d.vibes.beach ?? 0) >= 3 && !r.d.europe && r.d.region !== "Nordics") },
    { t: tr("Well under budget", "Bien sous le budget"), list: rows.filter((r) => ok(r) && estimateTotal(r.d, s.trip.nights, s.trip.level) < s.trip.budget * 0.6) },
  ].filter((c) => c.list.length >= 3);
  const used = new Set<string>();
  return (
    <Widget title={tr("Collections", "Collections")} sub={tr("Hand-picked sets to start from", "Des sélections pour démarrer")} href={sectionHref("collections", month)} cta={tr("All", "Toutes")} className="md:col-span-2 xl:col-span-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5">
        {cols.map((c) => {
          const top = [...c.list].sort((a, b) => b.score - a.score).find((r) => !used.has(r.d.id)) ?? c.list[0];
          used.add(top.d.id);
          return (
            <Link key={c.t} href={sectionHref("collections", month)} className="group relative block h-36 overflow-hidden rounded-[14px]">
              <Thumb d={top.d} className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <span className="absolute right-3 bottom-3 left-3 text-white">
                <span className="display block text-[17px] leading-tight">{c.t}</span>
                <span className="num text-[12px] opacity-90">
                  {c.list.length} {tr("places", "lieux")} · {dname(top.d, lang)}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </Widget>
  );
}

