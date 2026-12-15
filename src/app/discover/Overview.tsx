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
import { LEVEL_COLOR, MonthBar, Thumb, usePins, useArcLabel } from "./Sections";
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
    <div className="space-y-14">
      <Catalogue rows={rows} month={month} />

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11.5px] font-semibold tracking-[.08em] text-ink-3 uppercase">{tr("Plan with tools", "Planifier avec les outils")}</p>
            <h2 className="display mt-1 text-[28px] leading-tight md:text-[34px]">{tr("Every question in one tile", "Chaque question dans une tuile")}</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] text-ink-3">{tr("Trip month", "Mois du voyage")}</span>
            <MonthBar month={month} compact />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Widget bare title={tr("How far is it from Paris?", "C'est loin de Paris ?")} sub={tr(`${good.filter((r) => r.hours <= 3).length} places under 3 h · ${good.filter((r) => r.d.direct).length} direct`, `${good.filter((r) => r.hours <= 3).length} lieux à moins de 3 h · ${good.filter((r) => r.d.direct).length} en direct`)} href={link("map")} cta={tr("Open the map", "Ouvrir la carte")} className="overflow-hidden">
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
                <span key={n} className="grid h-14 place-items-center rounded-[10px] text-[12px] font-semibold text-white" style={{ background: c }}>
                  {n}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[12.5px] text-ink-3">{tr("Paste any link and it plays inside the app, for both of you.", "Collez un lien : il se lit dans l'app, pour vous deux.")}</p>
          </Widget>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11.5px] font-semibold tracking-[.08em] text-ink-3 uppercase">{tr("For the two of you", "Pour vous deux")}</p>
            <h2 className="display mt-1 text-[28px] leading-tight md:text-[34px]">{tr(`Best for you in ${M}`, `Le mieux pour vous en ${M}`)}</h2>
          </div>
          <Link href={link("places", { m: String(month) })} className="text-[13px] font-semibold text-clay-600 hover:underline">
            {tr(`All ${good.length} →`, `Les ${good.length} →`)}
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {best.map((r) => (
            <Link key={r.d.id} href={`/destinations/${r.d.id}`} className="group overflow-hidden rounded-[18px] border border-line bg-white transition-shadow hover:shadow-[var(--shadow-2)]">
              <Thumb d={r.d} className="h-44 w-full" />
              <div className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="display truncate text-[20px]">{dname(r.d, lang)}</p>
                  <span className="num text-[13px] font-bold text-sage-700">{r.score}%</span>
                </div>
                <p className="num mt-1 text-[12.5px] text-ink-3">
                  {r.hi != null ? `${r.hi}° · ` : ""}
                  {fmtMoney(r.total, lang)} · {hoursLabel(r.hours)}
                  {r.d.direct ? ` · ${tr("direct", "direct")}` : ""}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>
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
          <p className="text-[11.5px] font-semibold tracking-[.08em] text-ink-3 uppercase">{tr("The catalogue", "Le catalogue")}</p>
          <h1 className="display mt-1 text-[34px] leading-[1.05] md:text-[44px]">{tr("Start from a kind of trip", "Partez d'un type de voyage")}</h1>
        </div>
        <Link href={sectionHref("places", month)} className="text-[13px] font-semibold text-clay-600 hover:underline">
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
              <span className="block text-[12px] font-semibold opacity-90">
                {c.list.length} {tr("places", "lieux")} · {c.note}
              </span>
              <span className={cx("display block leading-[1.05]", i === 0 ? "text-[34px]" : "text-[22px]")}>{c.t}</span>
              {i === 0 && (
                <span className="mt-2 block text-[13px] opacity-90">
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
    <Widget title={tr("What papers do we each need?", "Quels papiers pour chacun ?")} sub={names} href={href} cta={tr("Details", "Détails")}>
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
    <Widget title={tr(`Is it a good month there?`, `Est-ce la bonne saison ?`)} sub={s.shortlist.length ? tr("Your shortlist, month by month", "Votre sélection, mois par mois") : tr("Top picks, month by month", "Meilleurs choix, mois par mois")} href={href} cta={tr("All places", "Tous")}>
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
    <Widget title={tr(`What does ${fmtMoney(s.trip.budget, "en")} buy?`, `Que permet ${fmtMoney(s.trip.budget, "fr")} ?`)} sub={tr(`For two, ${s.trip.nights} nights, flights included`, `À deux, ${s.trip.nights} nuits, vols compris`)} href={href} cta={tr("Explore", "Explorer")}>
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
    <Widget title={`${dname(a.d, lang)} ${tr("or", "ou")} ${dname(b.d, lang)} ?`} sub={tr("Head to head for your month", "Face à face pour votre mois")} href={sectionHref("compare", month, { c: ids.join(",") })} cta={tr("Compare more", "Comparer plus")}>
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
