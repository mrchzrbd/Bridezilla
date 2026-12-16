"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ALL } from "@/data/destinations";
import { REGIONS, REGION_FR, type Region } from "@/data/types";
import { useStore } from "@/lib/store";
import { MONTHS, fmtMoney, useT } from "@/lib/i18n";
import { useDests } from "@/lib/useDest";
import { useTrips } from "@/lib/useTrips";
import { warmTrip } from "@/lib/warm";
import { estimateTotal, hoursLabel } from "@/lib/logic";
import { heroOf, photoUrl } from "@/lib/live";
import { flag } from "@/lib/countries";
import { Icon } from "@/components/Icon";
import { SafeImg, commonsSrcs } from "@/components/SafeImg";
import { cx } from "@/components/ui";

/**
 * Ideas: the 103 hand-picked places, now only starting points.
 * One tap turns an idea into the couple's own editable trip in the builder.
 */
export function IdeasSection({ month }: { month: number }) {
  const { tr, lang } = useT();
  const router = useRouter();
  const { fromIdea } = useTrips();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState<Region | null>(null);
  const [inMonth, setInMonth] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return ALL.filter((d) => (!region || d.region === region) && (!n || `${d.name} ${d.country} ${d.guidePages.join(" ")}`.toLowerCase().includes(n)))
      .map((d) => ({ d, fit: d.bestMonths.includes(month) ? 2 : d.okMonths.includes(month) ? 1 : 0 }))
      .filter((x) => !inMonth || x.fit > 0)
      .sort((a, b) => b.fit - a.fit || (a.d.tier === "flagship" ? -1 : 1) - (b.d.tier === "flagship" ? -1 : 1));
  }, [q, region, inMonth, month]);

  const use = async (d: (typeof ALL)[number]) => {
    setBusy(d.id);
    const t = await fromIdea(d);
    setBusy(null);
    if (t) router.push(`/discover?t=${t.id}`);
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-[34px] leading-tight md:text-[42px]">{tr("Ideas to start from", "Des idées pour démarrer")}</h1>
          <p className="mt-1 max-w-[60ch] text-[16px] text-ink-2">
            {tr("Hand-picked places and combinations. Tap one to make it your own trip, then add, swap or drop any stop.", "Des lieux et combinaisons choisis à la main. Touchez-en un pour en faire votre voyage, puis ajoutez, changez ou retirez des étapes.")}
          </p>
        </div>
        <Link href="/discover?s=build" className="btn btn-primary"><Icon name="plus" size={16} /> {tr("Start from a blank trip", "Partir d'une page blanche")}</Link>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-full border border-line bg-white px-3 sm:max-w-[320px]">
          <Icon name="search" size={16} className="text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Filter ideas", "Filtrer les idées")} className="min-w-0 flex-1 bg-transparent text-[15.5px] outline-none" />
        </label>
        <button className="chip" data-on={inMonth} onClick={() => setInMonth((v) => !v)}>
          {tr(`Good in ${MONTHS.en[month - 1]}`, `Bien en ${MONTHS.fr[month - 1].toLowerCase()}`)}
        </button>
        <div className="scroll-x flex gap-1.5">
          <button className="chip shrink-0" data-on={!region} onClick={() => setRegion(null)}>{tr("Everywhere", "Partout")}</button>
          {REGIONS.map((r) => (
            <button key={r} className="chip shrink-0" data-on={region === r} onClick={() => setRegion(region === r ? null : r)}>{lang === "fr" ? REGION_FR[r] ?? r : r}</button>
          ))}
        </div>
      </div>

      <p className="text-[14.5px] text-ink-3">{tr(`${list.length} ideas`, `${list.length} idées`)}</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map(({ d, fit }) => {
          const h = heroOf(d);
          return (
            <article key={d.id} className="group overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-1)]">
              <div className="relative aspect-[4/3]">
                <SafeImg srcs={[h ? photoUrl(h, 500) : null]} alt={d.name} className="!absolute inset-0" imgClassName="group-hover:scale-105" fallback={<span className="bg-grain-sage absolute inset-0" />} />
                <span className={cx("absolute top-2.5 left-2.5 rounded-full px-2.5 py-1 text-[13px] font-semibold", fit === 2 ? "bg-sage-100 text-sage-800" : fit === 1 ? "bg-ochre-50 text-[#5d4310]" : "bg-white/90 text-ink-2")}>
                  {fit === 2 ? tr(`Great in ${MONTHS.en[month - 1]}`, `Idéal en ${MONTHS.fr[month - 1].toLowerCase()}`) : fit === 1 ? tr("Good then", "Bien à cette date") : tr("Off-season then", "Hors saison")}
                </span>
              </div>
              <div className="p-3.5">
                <p className="display text-[20px] leading-tight">{d.name}</p>
                <p className="text-[14px] text-ink-3">{flag(d.countryCode)} {d.country} · ✈ {hoursLabel(d.flightHours)}</p>
                <p className="mt-2 flex flex-wrap items-center gap-1 text-[14px]">
                  {d.guidePages.slice(0, 5).map((g, i) => (
                    <span key={g} className="flex items-center gap-1">
                      {i > 0 && <Icon name="arrowRight" size={13} className="text-ink-4" />}
                      <span className="rounded-full bg-linen px-2 py-0.5">{g}</span>
                    </span>
                  ))}
                </p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => use(d)} disabled={!!busy} className="btn btn-primary flex-1 justify-center text-[15px] disabled:opacity-60">
                    {busy === d.id ? <span className="spinner" /> : <Icon name="plus" size={17} />} {tr("Make it our trip", "En faire notre voyage")}
                  </button>
                  <Link href={`/destinations/${d.id}`} className="btn border border-line text-[15px]">{tr("Guide", "Guide")}</Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Our trips: every combination the couple built, side by side. */
export function TripsSection({ month }: { month: number }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { list, remove } = useTrips();
  const { get } = useDests();
  if (!list.length)
    return (
      <div className="grid place-items-center rounded-[24px] border border-dashed border-line p-10 text-center">
        <p className="display text-[26px]">{tr("No trip yet", "Pas encore de voyage")}</p>
        <p className="mt-1 text-[15.5px] text-ink-2">{tr("Type a first place, it takes ten seconds.", "Tapez un premier lieu, ça prend dix secondes.")}</p>
        <Link href="/discover?s=build" className="btn btn-primary mt-4">{tr("Build a trip", "Composer un voyage")}</Link>
      </div>
    );
  return (
    <div className="space-y-4">
      <h1 className="display text-[34px] leading-tight">{tr("Our trips", "Nos voyages")}</h1>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((t) => {
          const d = get(t.id);
          const nights = t.stops.reduce((a, x) => a + x.nights, 0);
          const total = d ? estimateTotal(d, nights, s.trip.level) : null;
          const fit = d ? (d.bestMonths.includes(month) ? 2 : d.okMonths.includes(month) ? 1 : 0) : 0;
          return (
            <article key={t.id} className="overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-1)]">
              <div className="flex h-[110px]">
                {t.stops.slice(0, 4).map((x) => (
                  <SafeImg key={x.title} srcs={commonsSrcs(x.snap.image, 330)} alt="" className="h-full min-w-0 flex-1" fallback={<span className="bg-grain-sage absolute inset-0" />} />
                ))}
              </div>
              <div className="p-4">
                <p className="display text-[20px] leading-tight">{t.name || t.stops.map((x) => x.snap.name[lang]).join(" · ") || tr("Empty trip", "Voyage vide")}</p>
                <p className="mt-1 text-[14.5px] text-ink-3">
                  <span className="num">{nights}</span> {tr("nights", "nuits")} · {t.stops.length} {tr(t.stops.length > 1 ? "stops" : "stop", t.stops.length > 1 ? "étapes" : "étape")}
                  {total ? ` · ≈ ${fmtMoney(total, lang)}` : ""}
                </p>
                {d && (
                  <p className="mt-2 text-[14.5px]">
                    <span className={cx("rounded-full px-2 py-0.5 font-semibold", fit === 2 ? "bg-sage-100 text-sage-800" : fit === 1 ? "bg-ochre-50 text-[#5d4310]" : "bg-clay-100 text-clay-800")}>{MONTHS[lang][month - 1]}</span>{" "}
                    <span className="text-ink-3">{tr("best: ", "idéal : ")}{d.bestMonths.map((m) => MONTHS[lang][m - 1].slice(0, 3)).join(", ") || "—"}</span>
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <Link href={`/discover?t=${t.id}`} className="btn border border-line text-[15px]">{tr("Edit", "Modifier")}</Link>
                  <Link href={`/destinations/${t.id}`} onPointerEnter={() => warmTrip(d)} onFocus={() => warmTrip(d)} onTouchStart={() => warmTrip(d)} className="btn btn-primary flex-1 justify-center text-[15px]">{tr("Trip page", "Page du voyage")}</Link>
                  <button onClick={() => window.confirm(tr("Delete this trip for both of you?", "Supprimer ce voyage pour vous deux ?")) && remove(t.id)} className="icon-btn" aria-label={tr("Delete", "Supprimer")}><Icon name="trash" size={16} /></button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
