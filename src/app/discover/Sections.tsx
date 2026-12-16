"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { dname, hoursLabel, tagline } from "@/lib/logic";
import { MONTHS, MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { flag, countryName } from "@/lib/countries";
import { usePhoto } from "@/components/DestinationCard";
import { Icon } from "@/components/Icon";
import { Photo, cx } from "@/components/ui";
import { VISA_SHORT, type VisaLevel } from "@/components/Visa";
import { ExploreMap, type ExplorePin } from "@/components/ExploreMap";
import { COLORS, CompareTable, SeasonsTable, useExploreRows, type Row } from "./Workspace";
import { sectionHref } from "./nav";
import { EntryPlanner } from "@/components/EntryPlanner";
import { BudgetBuilder, RevealCompare } from "./Playground";

/* ------------------------------------------------------------------ shared bits */

export type ColorBy = "fit" | "weather" | "price" | "visa";

export function pinColor(r: Row, by: ColorBy, budget: number) {
  if (by === "weather") return r.rating === "great" ? COLORS.great : r.rating === "fine" ? COLORS.ochre : COLORS.avoid;
  if (by === "price") return r.total <= budget * 0.75 ? COLORS.great : r.total <= budget ? COLORS.ochre : COLORS.clay;
  if (by === "visa") return !r.visa ? COLORS.avoid : r.visa.level === "easy" ? COLORS.great : r.visa.level === "online" || r.visa.level === "arrival" ? COLORS.ochre : COLORS.clay;
  return r.score >= 80 ? COLORS.great : r.score >= 65 ? "#7f9563" : r.score >= 50 ? COLORS.ochre : COLORS.avoid;
}

export function priceTag(n: number, lang: string) {
  return n >= 10000 ? `${Math.round(n / 1000)}k€` : `${(n / 1000).toFixed(1).replace(".", lang === "fr" ? "," : ".")}k€`;
}

export function usePins(rows: Row[], by: ColorBy, onlyGood = true) {
  const { s } = useStore();
  const { lang } = useT();
  return useMemo<ExplorePin[]>(
    () =>
      rows.map((r) => ({
        id: r.d.id,
        lat: r.d.lat,
        lon: r.d.lon,
        name: dname(r.d, lang),
        tag: by === "weather" && r.hi != null ? `${r.hi}°` : by === "fit" ? `${r.score}%` : by === "visa" ? (r.visa ? VISA_SHORT[r.visa.level][lang] : "?") : priceTag(r.total, lang),
        color: pinColor(r, by, s.trip.budget),
        dim: onlyGood && r.rating === "avoid",
      })),
    [rows, by, s.trip.budget, lang, onlyGood],
  );
}

export function useArcLabel(rows: Row[]) {
  const { lang, tr } = useT();
  return (id: string) => {
    const r = rows.find((x) => x.d.id === id);
    if (!r) return "";
    return `${dname(r.d, lang)} · ${r.km.toLocaleString(lang)} km · ${hoursLabel(r.hours)}${r.d.direct ? ` · ${tr("direct", "direct")}` : ""}`;
  };
}

/** Month chips that drive every widget; the month lives in the address. */
export function MonthBar({ month, compact }: { month: number; compact?: boolean }) {
  const { lang, tr } = useT();
  const router = useRouter();
  const sp = useSearchParams();
  const go = (m: number) => {
    const p = new URLSearchParams(sp.toString());
    p.set("m", String(m));
    router.replace(`/discover?${p}`, { scroll: false });
  };
  return (
    <div className={cx("flex flex-wrap gap-1", compact && "gap-0.5")} role="radiogroup" aria-label={tr("Month", "Mois")}>
      {MONTHS[lang].map((name, i) => (
        <button
          key={i}
          role="radio"
          aria-checked={month === i + 1}
          onClick={() => go(i + 1)}
          className={cx(
            "num rounded-full border px-2.5 py-1.5 text-[14px] font-semibold capitalize transition-colors",
            month === i + 1 ? "border-ink bg-ink text-ivory" : "border-line bg-white text-ink-2 hover:border-ink-3",
          )}
          title={MONTHS_LONG[lang][i]}
        >
          {name.toLowerCase().startsWith("juin") ? "Juin" : name.toLowerCase().startsWith("juil") ? "Juil" : name.slice(0, 3)}
        </button>
      ))}
    </div>
  );
}

export function SectionHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="display text-[32px] leading-[1.05] md:text-[40px]">{title}</h1>
        {sub && <p className="mt-2 max-w-[62ch] text-[15.5px] text-ink-3">{sub}</p>}
      </div>
      {children}
    </header>
  );
}

export function ColorSwitch({ value, onChange }: { value: ColorBy; onChange: (v: ColorBy) => void }) {
  const { tr } = useT();
  const opts: [ColorBy, string][] = [
    ["fit", tr("Fit", "Score")],
    ["weather", tr("Weather", "Météo")],
    ["price", tr("Price", "Prix")],
    ["visa", tr("Visa", "Visa")],
  ];
  return (
    <div className="flex gap-0.5 rounded-full bg-white/95 p-1 shadow-[var(--shadow-2)] backdrop-blur" role="radiogroup" aria-label={tr("Colour the pins by", "Colorer les points par")}>
      {opts.map(([k, label]) => (
        <button key={k} role="radio" aria-checked={value === k} onClick={() => onChange(k)} className={cx("rounded-full px-3 py-1.5 text-[14px] font-semibold transition-colors", value === k ? "bg-ink text-ivory" : "text-ink-2 hover:bg-linen")}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Thumb({ d, className }: { d: Destination; className?: string }) {
  const { lang } = useT();
  const { data } = usePhoto(d, { width: 330 });
  return <Photo src={data?.src} alt={dname(d, lang)} className={className} sizes="120px" />;
}

const LEVEL_ORDER: VisaLevel[] = ["easy", "online", "arrival", "hard", "unknown"];
export const LEVEL_COLOR: Record<VisaLevel, string> = { easy: "#4f6b3a", online: "#c99a2e", arrival: "#d9b26a", hard: "#c2643c", unknown: "#9a9a92" };

/* ------------------------------------------------------------------ map */

export function MapSection({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { rows } = useExploreRows([month]);
  const [by, setBy] = useState<ColorBy>("fit");
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const pins = usePins(rows, by);
  const arcLabel = useArcLabel(rows);
  const sel = rows.find((r) => r.d.id === (selected ?? hover)) ?? null;
  const bands = [
    { k: tr("Under 3 h", "Moins de 3 h"), f: (r: Row) => r.hours <= 3 },
    { k: tr("3 to 8 h", "3 à 8 h"), f: (r: Row) => r.hours > 3 && r.hours <= 8 },
    { k: tr("8 to 14 h", "8 à 14 h"), f: (r: Row) => r.hours > 8 && r.hours <= 14 },
    { k: tr("Over 14 h", "Plus de 14 h"), f: (r: Row) => r.hours > 14 },
  ];
  const good = rows.filter((r) => r.rating !== "avoid");
  return (
    <section>
      <SectionHead
        title={tr("Map from Paris", "Carte depuis Paris")}
        sub={tr(
          `Every place, with Paris-CDG at the centre and rings at 1,000 to 15,000 km. Faded pins are out of season in ${MONTHS_LONG.en[month - 1]}. Hover or tap a pin for its flight line.`,
          `Tous les lieux, avec Paris-CDG au centre et des cercles de 1 000 à 15 000 km. Les points pâles sont hors saison en ${MONTHS_LONG.fr[month - 1]}. Survolez ou touchez un point pour sa ligne de vol.`,
        )}
      >
        <MonthBar month={month} compact />
      </SectionHead>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative h-[68svh] min-h-[460px] overflow-hidden rounded-[var(--radius-lg)] shadow-[var(--shadow-1)]">
          <ExploreMap
            pins={pins}
            hover={hover}
            selected={selected}
            arcLabel={arcLabel}
            onHover={setHover}
            onSelect={setSelected}
            fitKey={`map:${month}`}
            ringLabel={(km) => `${km.toLocaleString(lang)} km`}
            className="h-full w-full"
            overlay={
              <div className="absolute top-3 left-3 z-10">
                <ColorSwitch value={by} onChange={setBy} />
              </div>
            }
          />
        </div>
        <div className="space-y-4">
          <div className="rounded-[var(--radius-lg)] border border-line bg-white p-4">
            {sel ? (
              <>
                <Thumb d={sel.d} className="h-36 w-full rounded-[12px]" />
                <p className="mt-3 text-[13.5px] text-ink-3">
                  {flag(sel.d.country)} {countryName(sel.d.country, lang)}
                </p>
                <p className="display text-[22px] leading-tight">{dname(sel.d, lang)}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[14.5px]">
                  <Stat k={tr("From Paris", "De Paris")} v={`${sel.km.toLocaleString(lang)} km`} />
                  <Stat k={tr("Flight", "Vol")} v={`${hoursLabel(sel.hours)}${sel.d.direct ? ` · ${tr("direct", "direct")}` : ""}`} />
                  <Stat k={tr("For two", "À deux")} v={fmtMoney(sel.total, lang)} />
                  <Stat k={MONTHS_LONG[lang][month - 1]} v={sel.hi != null ? `${sel.hi}°` : "—"} />
                </dl>
                <Link href={`/destinations/${sel.d.id}`} className="btn btn-primary mt-4 w-full justify-center">
                  {tr("Open the guide", "Ouvrir le guide")}
                </Link>
              </>
            ) : (
              <p className="text-[15px] text-ink-3">{tr("Pick a pin to see the place here.", "Choisissez un point pour voir le lieu ici.")}</p>
            )}
          </div>
          <div className="rounded-[var(--radius-lg)] border border-line bg-white p-4">
            <p className="text-[15.5px] font-semibold">{tr("How far, in season", "À quelle distance, en saison")}</p>
            <div className="mt-3 space-y-2.5">
              {bands.map((b) => {
                const n = good.filter(b.f).length;
                return (
                  <div key={b.k} className="text-[14.5px]">
                    <div className="flex justify-between">
                      <span>{b.k}</span>
                      <span className="num font-semibold">{n}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-linen">
                      <div className="h-full rounded-full bg-sage-500" style={{ width: `${(n / Math.max(1, good.length)) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[13px] font-semibold tracking-wide text-ink-3 uppercase">{k}</dt>
      <dd className="num font-semibold">{v}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ when */

export function WhenSection({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { rows } = useExploreRows([month]);
  const [scope, setScope] = useState<"short" | "all">(s.shortlist.length >= 2 ? "short" : "all");
  const list = scope === "short" ? rows.filter((r) => s.shortlist.includes(r.d.id)) : rows.filter((r) => r.rating !== "avoid").sort((a, b) => b.score - a.score);
  return (
    <section>
      <SectionHead
        title={tr("When to go", "Quand partir")}
        sub={tr("Each cell is the month's average high, coloured by how good the season is. Click a month to sort by it.", "Chaque case montre la maximale moyenne du mois, colorée selon la saison. Cliquez un mois pour trier.")}
      >
        <div className="flex gap-1 rounded-full bg-linen p-1" role="radiogroup">
          {(
            [
              ["short", tr(`Shortlist (${s.shortlist.length})`, `Sélection (${s.shortlist.length})`)],
              ["all", tr(`Good in ${MONTHS_LONG.en[month - 1]}`, `Bien en ${MONTHS_LONG.fr[month - 1]}`)],
            ] as const
          ).map(([k, label]) => (
            <button key={k} role="radio" aria-checked={scope === k} onClick={() => setScope(k)} className={cx("rounded-full px-3 py-1.5 text-[14px] font-semibold", scope === k ? "bg-ink text-ivory" : "text-ink-2")}>
              {label}
            </button>
          ))}
        </div>
      </SectionHead>
      <div className="mb-4">
        <MonthBar month={month} />
      </div>
      {list.length ? (
        <SeasonsTable rows={list} highlight={[month]} />
      ) : (
        <p className="rounded-[var(--radius-lg)] bg-linen p-6 text-[15.5px] text-ink-3">
          {tr("Your shortlist is empty. Add places from ", "Votre sélection est vide. Ajoutez des lieux depuis ")}
          <Link href={sectionHref("places", month)} className="font-semibold text-clay-600 underline">
            {tr("All places", "Tous les lieux")}
          </Link>
          .
        </p>
      )}
      <p className="mt-3 text-[13.5px] text-ink-3">{tr("Climate: NASA POWER 2001–2025 and Open-Meteo. ", "Climat : NASA POWER 2001–2025 et Open-Meteo. ")}{lang === "fr" ? "Détails dans Sources." : "Details in Sources."}</p>
    </section>
  );
}

/* ------------------------------------------------------------------ budget */

export function BudgetSection({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { rows } = useExploreRows([month]);
  const [cap, setCap] = useState(s.trip.budget);
  const max = Math.ceil(Math.max(...rows.map((r) => r.total)) / 1000) * 1000;
  const bins = Array.from({ length: Math.ceil(max / 1000) }, (_, i) => rows.filter((r) => r.total >= i * 1000 && r.total < (i + 1) * 1000));
  const top = Math.max(...bins.map((b) => b.length), 1);
  const fits = rows.filter((r) => r.total <= cap && r.rating !== "avoid").sort((a, b) => b.score - a.score);
  return (
    <section>
      <SectionHead
        title={tr("Budget", "Budget")}
        sub={tr(
          `Estimated total for two, ${s.trip.nights} nights, flights included, from World Bank price levels. Your budget in settings is ${fmtMoney(s.trip.budget, "en")}.`,
          `Total estimé à deux, ${s.trip.nights} nuits, vols compris, d'après les niveaux de prix de la Banque mondiale. Votre budget est de ${fmtMoney(s.trip.budget, "fr")}.`,
        )}
      >
        <MonthBar month={month} compact />
      </SectionHead>
      <div className="mb-6">
        <BudgetBuilder month={month} />
      </div>
      <div className="rounded-[var(--radius-lg)] border border-line bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[16px]">
            <span className="num display text-[30px]">{fits.length}</span> {tr(`places in season under ${fmtMoney(cap, "en")}`, `lieux de saison sous ${fmtMoney(cap, "fr")}`)}
          </p>
          <button className="chip" onClick={() => setCap(s.trip.budget)}>
            {tr("Reset to our budget", "Revenir à notre budget")}
          </button>
        </div>
        <div className="mt-5 flex h-36 items-end gap-1" aria-hidden>
          {bins.map((b, i) => (
            <div key={i} className="flex-1 rounded-t-[4px] transition-colors" style={{ height: `${(b.length / top) * 100}%`, minHeight: b.length ? 4 : 0, background: (i + 1) * 1000 <= cap ? COLORS.great : "#d6d0c2" }} title={`${i}–${i + 1}k€ · ${b.length}`} />
          ))}
        </div>
        <input type="range" min={1000} max={max} step={250} value={cap} onChange={(e) => setCap(Number(e.target.value))} className="mt-3 w-full accent-[var(--color-sage-600)]" aria-label={tr("Budget cap", "Plafond de budget")} />
        <div className="num flex justify-between text-[13.5px] text-ink-3">
          <span>1 000 €</span>
          <span>{fmtMoney(max, lang)}</span>
        </div>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {fits.slice(0, 18).map((r) => (
          <Link key={r.d.id} href={`/destinations/${r.d.id}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-2.5 transition-shadow hover:shadow-[var(--shadow-2)]">
            <Thumb d={r.d} className="h-16 w-20 shrink-0 rounded-[10px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15.5px] font-semibold">{dname(r.d, lang)}</p>
              <p className="truncate text-[13.5px] text-ink-3">{tagline(r.d, lang)}</p>
            </div>
            <div className="text-right">
              <p className="num text-[15.5px] font-semibold">{fmtMoney(r.total, lang)}</p>
              <p className="num text-[13px] text-ink-3">{Math.round((r.total / cap) * 100)}%</p>
            </div>
          </Link>
        ))}
      </div>
      {fits.length > 18 && (
        <Link href={sectionHref("places", month, { b: `0,${cap}` })} className="btn btn-secondary mt-4">
          {tr(`See all ${fits.length}`, `Voir les ${fits.length}`)}
        </Link>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ entry */

export function EntrySection({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { rows, visa } = useExploreRows([month]);
  const [inSeason, setInSeason] = useState(true);
  const list = rows.filter((r) => !inSeason || r.rating !== "avoid");
  const groups = LEVEL_ORDER.map((lv) => ({ lv, items: list.filter((r) => (r.visa?.level ?? "unknown") === lv).sort((a, b) => b.score - a.score) })).filter((g) => g.items.length);
  const names = s.travellers.map((t) => t.name).join(tr(" and ", " et "));
  return (
    <section>
      <SectionHead
        title={tr("Entry and visas", "Entrée et visas")}
        sub={tr(
          `What ${names} each need, from your passports in the profile and the passport-index dataset. Each place's guide has the full steps, fees and official links.`,
          `Ce qu'il faut à ${names}, d'après vos passeports dans le profil et le jeu de données passport-index. Le guide de chaque lieu donne les étapes, frais et liens officiels.`,
        )}
      >
        <label className="flex cursor-pointer items-center gap-2 text-[14.5px] font-semibold">
          <input type="checkbox" checked={inSeason} onChange={(e) => setInSeason(e.target.checked)} className="accent-[var(--color-sage-600)]" />
          {tr(`Only places good in ${MONTHS_LONG.en[month - 1]}`, `Seulement les lieux bien en ${MONTHS_LONG.fr[month - 1]}`)}
        </label>
      </SectionHead>
      {visa.missingNationality.length > 0 && (
        <p className="mb-4 rounded-[12px] bg-clay-50 p-3 text-[14.5px]">
          {tr("Add both nationalities in the profile to see entry rules.", "Ajoutez les deux nationalités dans le profil pour voir les règles d'entrée.")}{" "}
          <Link href="/account" className="font-semibold underline">
            {tr("Profile", "Profil")}
          </Link>
        </p>
      )}
      <EntryFocus month={month} />
      <h2 className="display mt-12 mb-3 text-[26px]">{tr("Every place, by how much paperwork", "Tous les lieux, selon la paperasse")}</h2>
      <div className="mb-5 flex h-3 overflow-hidden rounded-full" aria-hidden>
        {groups.map((g) => (
          <div key={g.lv} style={{ flex: g.items.length, background: LEVEL_COLOR[g.lv] }} />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {groups.map((g) => (
          <div key={g.lv} className="rounded-[var(--radius-lg)] border border-line bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="flex items-center gap-2 text-[16px] font-semibold">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_COLOR[g.lv] }} />
                {g.lv === "easy" ? tr("No visa for either of you", "Aucun visa pour vous deux") : tr(`Worst case: ${VISA_SHORT[g.lv].en}`, `Au pire : ${VISA_SHORT[g.lv].fr}`)}
              </p>
              <span className="num text-[14.5px] text-ink-3">{g.items.length}</span>
            </div>
            <ul className="space-y-1.5">
              {g.items.slice(0, 10).map((r) => (
                <li key={r.d.id}>
                  <Link href={`/destinations/${r.d.id}#entry`} className="flex items-center justify-between gap-2 rounded-[8px] px-2 py-1.5 text-[15px] hover:bg-linen">
                    <span className="truncate">
                      {flag(r.d.country)} {dname(r.d, lang)}
                    </span>
                    <span className="flex shrink-0 gap-1">
                      {r.visa?.people.map((p) => (
                        <span key={p.traveller.id} className="rounded-full px-2 py-0.5 text-[13px] font-semibold text-white" style={{ background: LEVEL_COLOR[p.result.level] }} title={p.result.text[lang]}>
                          {p.traveller.name.slice(0, 1)}
                        </span>
                      ))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {g.items.length > 10 && (
              <Link href={sectionHref("places", month, g.lv === "easy" ? { visa: "1" } : {})} className="mt-2 inline-block px-2 text-[14px] font-semibold text-clay-600">
                {tr(`+ ${g.items.length - 10} more`, `+ ${g.items.length - 10} de plus`)}
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ compare */

export function CompareSection({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { rows } = useExploreRows([month]);
  const sp = useSearchParams();
  const router = useRouter();
  const fromUrl = (sp.get("c") ?? "").split(",").filter((id) => BY_ID[id]);
  const picks = useMemo(() => [...rows].sort((a, b) => b.score - a.score), [rows]);
  const ids = fromUrl.length ? fromUrl.slice(0, 4) : (s.shortlist.length >= 2 ? s.shortlist : picks.map((r) => r.d.id)).slice(0, 3);
  const setIds = (next: string[]) => {
    const p = new URLSearchParams(sp.toString());
    p.set("s", "compare");
    p.set("c", next.join(","));
    router.replace(`/discover?${p}`, { scroll: false });
  };
  const [q, setQ] = useState("");
  const options = (s.shortlist.length ? [...s.shortlist.map((id) => BY_ID[id]).filter(Boolean), ...ALL] : ALL)
    .filter((d, i, a) => a.indexOf(d) === i && !ids.includes(d.id))
    .filter((d) => !q || dname(d, lang).toLowerCase().includes(q.toLowerCase()))
    .slice(0, 12);
  return (
    <section>
      <SectionHead
        title={tr("Compare", "Comparer")}
        sub={tr("Up to four places side by side. The best value in each row is marked. Starts with your shortlist.", "Jusqu'à quatre lieux côte à côte. La meilleure valeur de chaque ligne est marquée. Démarre avec votre sélection.")}
      >
        <MonthBar month={month} compact />
      </SectionHead>
      <div className="mb-8">
        <RevealCompare month={month} a={ids[0]} b={ids[1]} />
      </div>
      {ids.length < 4 && (
        <div className="mb-4 rounded-[var(--radius-lg)] border border-line bg-white p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14.5px] font-semibold">{tr("Add a place", "Ajouter un lieu")}</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Search…", "Chercher…")} className="h-8 rounded-full border border-line px-3 text-[14.5px]" aria-label={tr("Search a place to add", "Chercher un lieu à ajouter")} />
            {options.map((d) => (
              <button key={d.id} className="chip !h-8 !text-[14px]" onClick={() => setIds([...ids, d.id])}>
                <Icon name="plus" size={15} /> {dname(d, lang)}
              </button>
            ))}
          </div>
        </div>
      )}
      {ids.length ? <CompareTable ids={ids} rows={rows} onRemove={(id) => setIds(ids.filter((x) => x !== id))} onClose={() => setIds([])} /> : <p className="text-ink-3">{tr("Add two places to compare.", "Ajoutez deux lieux à comparer.")}</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ entry: deadlines and one place in depth */

const MAIN_STEP_WEEKS: Record<VisaLevel, number> = { easy: 0, online: 6, arrival: 2, hard: 12, unknown: 8 };

function EntryFocus({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { rows } = useExploreRows([month]);
  const ids = (s.shortlist.length ? s.shortlist : rows.filter((r) => r.rating !== "avoid").sort((a, b) => b.score - a.score).map((r) => r.d.id)).slice(0, 8);
  const [pick, setPick] = useState(ids[0]);
  const start = s.trip.start ?? (() => {
    const w = new Date((s.wedding?.date ?? "2027-07-17") + "T12:00:00");
    w.setDate(w.getDate() + 2);
    return w.toISOString().slice(0, 10);
  })();
  const t0 = Date.now(), t1 = new Date(start + "T12:00:00").getTime();
  const span = Math.max(1, t1 - t0);
  const marks = ids
    .map((id) => rows.find((r) => r.d.id === id))
    .filter((r): r is Row => !!r && !!r.visa)
    .flatMap((r) =>
      r.visa!.people
        .filter((p) => p.result.level !== "easy")
        .map((p) => {
          const at = t1 - MAIN_STEP_WEEKS[p.result.level] * 7 * 86400000;
          return { id: r.d.id, name: dname(r.d, lang), who: p.traveller.name, level: p.result.level, at };
        }),
    )
    .sort((a, b) => a.at - b.at);
  const d = BY_ID[pick];
  const fmt = (t: number) => new Date(t).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  return (
    <div>
      <div className="rounded-[24px] bg-ink p-5 text-ivory md:p-7">
        <p className="text-[13.5px] font-semibold tracking-[.12em] text-clay-300 uppercase">{tr("Paper deadlines", "Échéances des papiers")}</p>
        <h2 className="display mt-1 text-[28px] leading-tight md:text-[36px]">{tr("When each of you must apply, for your shortlist", "Quand chacun doit faire sa demande, pour votre sélection")}</h2>
        <div className="relative mt-10 mb-4 h-1.5 rounded-full bg-white/15">
          <span className="absolute -top-7 left-0 text-[13px] text-ivory/60">{tr("Today", "Aujourd'hui")}</span>
          <span className="absolute -top-7 right-0 text-[13px] font-semibold">{tr("Departure", "Départ")} · {fmt(t1)}</span>
          {marks.map((m, i) => {
            const x = Math.max(0, Math.min(100, ((m.at - t0) / span) * 100));
            return (
              <button
                key={m.id + m.who}
                onClick={() => setPick(m.id)}
                className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${x}%` }}
                aria-label={`${m.name}, ${m.who}: ${fmt(m.at)}`}
              >
                <span className="block h-4 w-4 rounded-full border-2 border-ink" style={{ background: LEVEL_COLOR[m.level] }} />
                <span className={cx("absolute left-1/2 mt-2 -translate-x-1/2 rounded-[10px] bg-white px-2.5 py-1.5 text-left text-[13px] whitespace-nowrap text-ink shadow-[var(--shadow-2)]", i % 2 ? "top-full" : "top-full translate-y-8")}>
                  <b>{m.who}</b> · {m.name}
                  <span className="block text-ink-3">{tr("apply by", "à faire avant le")} {fmt(m.at)}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="h-24" />
        {!marks.length && <p className="text-[15px] text-ivory/70">{tr("Nothing to apply for on your shortlist: passports and ID cards are enough.", "Rien à demander pour votre sélection : passeports et cartes suffisent.")}</p>}
      </div>

      <div className="mt-8">
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[14.5px] font-semibold">{tr("Full plan for", "Plan complet pour")}</span>
          {ids.map((id) => (
            <button key={id} onClick={() => setPick(id)} className={cx("chip !h-8 !text-[14px]", pick === id && "!bg-ink !text-ivory")}>
              {dname(BY_ID[id], lang)}
            </button>
          ))}
        </div>
        {d && <EntryPlanner d={d} />}
      </div>
    </div>
  );
}
