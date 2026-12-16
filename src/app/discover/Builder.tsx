"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { MONTHS, fmtMoney, useT } from "@/lib/i18n";
import { warmTrip } from "@/lib/warm";
import { useFetch } from "@/lib/useFetch";
import { useDests } from "@/lib/useDest";
import { useTrips } from "@/lib/useTrips";
import { comfort, coolStop, hop, km, tripMonths, type TripPlan, type TripStop } from "@/lib/trips";
import type { StopHit } from "@/lib/stops";
import { estimateTotal, hoursLabel } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { ALL } from "@/data/destinations";
import { heroOf, photoUrl } from "@/lib/live";
import { Icon, type IconName } from "@/components/Icon";
import { MapView, type MapPoint } from "@/components/MapView";
import { SafeImg, commonsSrcs } from "@/components/SafeImg";
import { useCoupleVisa, VISA_SHORT } from "@/components/Visa";
import { cx } from "@/components/ui";

export const KIND_FR: Record<string, string> = { island: "île", park: "parc", mountain: "montagne", beach: "plage", "big city": "grande ville", city: "ville", region: "région" };
const kindLabel = (k: string | null, lang: string) => (k ? (lang === "fr" ? KIND_FR[k] ?? k : k) : "");

const MODE_ICON: Record<ReturnType<typeof hop>["mode"], IconName> = { walk: "pin", drive: "car", train: "train", ferry: "boat", flight: "plane" };

/**
 * Build a trip from any places on Earth: type a city, island or region, add it, set the nights.
 * The app then works out months, flights, transfers, budget and papers for that exact combination.
 */
export function Builder() {
  const { tr, lang } = useT();
  const { s } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const { trips, list, addStop, edit, remove, fromIdea } = useTrips();
  // "new" = the blank start screen, even when older trips exist
  const [tripId, setTripId] = useState<string | null>(sp.get("t"));
  const trip = tripId && tripId !== "new" ? trips[tripId] : null;
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  // open the newest trip when arriving without one
  useEffect(() => {
    if (!tripId && list[0]) setTripId(list[0].id);
  }, [tripId, list]);
  useEffect(() => {
    if (tripId && tripId !== "new" && sp.get("t") !== tripId) router.replace(`/discover?t=${tripId}${sp.get("preview") ? "&preview=1" : ""}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripId]);

  const add = async (title: string, newTrip = false) => {
    setBusy(title);
    setFailed(null);
    const r = await addStop(newTrip || !trip ? null : trip.id, title);
    setBusy(null);
    if (!r.ok) setFailed(title);
    if (r.trip) setTripId(r.trip.id);
  };

  return (
    <div className="space-y-6">
      <header className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-end">
        <div>
          <p className="text-[14.5px] font-semibold text-clay-600">{tr("Any city, island or region in the world", "N'importe quelle ville, île ou région du monde")}</p>
          <h1 className="display mt-1 text-[38px] leading-[1.05] md:text-[52px]">{tr("Build your honeymoon", "Composez votre lune de miel")}</h1>
          <p className="mt-2 max-w-[52ch] text-[16px] text-ink-2">
            {tr("One place or five. Add them in order, set the nights; the app checks the months, flights, transfers, budget and papers for that exact trip.", "Un endroit ou cinq. Ajoutez-les dans l'ordre, réglez les nuits ; l'app vérifie mois, vols, trajets, budget et papiers pour ce voyage précis.")}
          </p>
        </div>
        <StopSearch onPick={(h) => add(h.title)} busy={busy} placeholder={trip?.stops.length ? tr("Add another stop: Shanghai, Kyoto, Zanzibar…", "Ajouter une étape : Shanghai, Kyoto, Zanzibar…") : tr("Where to? Beijing, Bali, Santorini, Patagonia…", "Où ça ? Pékin, Bali, Santorin, Patagonie…")} />
      </header>
      {failed && <p className="rounded-[12px] bg-clay-50 px-4 py-2.5 text-[15px] text-clay-800">{tr(`Couldn't load ${failed} right now. Try again in a moment.`, `Impossible de charger ${failed} pour l'instant. Réessayez dans un instant.`)}</p>}

      {list.length > 0 && (
        <div className="scroll-x flex gap-2">
          {list.map((t) => (
            <button key={t.id} onClick={() => setTripId(t.id)} className="chip shrink-0" data-on={t.id === tripId}>
              {t.name || t.stops.map((x) => x.snap.name[lang]).join(" · ") || tr("Empty trip", "Voyage vide")}
            </button>
          ))}
          <button onClick={() => setTripId("new")} className="chip shrink-0" data-on={tripId === "new"}><Icon name="plus" size={16} /> {tr("New trip", "Nouveau voyage")}</button>
        </div>
      )}

      {trip && trip.stops.length > 0 ? (
        <TripBoard key={trip.id} trip={trip} onEdit={(f) => edit(trip.id, f)} onAdd={(t) => add(t)} busy={busy} onDelete={() => { remove(trip.id); setTripId(null); }} />
      ) : (
        <StartPoints onIdea={async (d) => { setBusy(d.name); const t = await fromIdea(d); setBusy(null); if (t) setTripId(t.id); else setFailed(d.name); }} onPick={(title) => add(title, true)} busy={busy} />
      )}
      <p className="text-[13.5px] text-ink-3">
        {tr("Places and photos: Wikivoyage and Wikidata. Climate: two recent years of daily weather from Open-Meteo. Distances and times are estimates; the trip page shows the live flights and hotels.", "Lieux et photos : Wikivoyage et Wikidata. Climat : deux années récentes de météo quotidienne (Open-Meteo). Distances et durées estimées ; la page du voyage montre vols et hôtels en direct.")}
        {s.trips && Object.keys(s.trips).length > 0 && ` ${tr("Your trips are shared between your two phones.", "Vos voyages sont partagés entre vos deux téléphones.")}`}
      </p>
    </div>
  );
}

/* ================================================================== search */

function StopSearch({ onPick, busy, placeholder }: { onPick: (h: StopHit) => void; busy: string | null; placeholder: string }) {
  const { tr, lang } = useT();
  const [q, setQ] = useState("");
  const [deb, setDeb] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setDeb(q.trim()), 220);
    return () => clearTimeout(t);
  }, [q]);
  const { data, loading } = useFetch<{ hits: StopHit[] }>(deb.length >= 2 ? `/api/stops/search?q=${encodeURIComponent(deb)}` : null);
  const hits = data?.hits ?? [];
  const pick = (h: StopHit) => { onPick(h); setQ(""); setOpen(false); };
  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-[20px] border border-line bg-white p-2 pl-4 shadow-[var(--shadow-2)] focus-within:border-ink">
        <Icon name="search" size={20} className="shrink-0 text-ink-3" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((i) => Math.min(i + 1, hits.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setHi((i) => Math.max(i - 1, 0)); }
            if (e.key === "Enter" && hits[hi]) pick(hits[hi]);
          }}
          placeholder={placeholder}
          aria-label={tr("Search a place", "Chercher un lieu")}
          className="h-12 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink-4"
        />
        {busy ? <span className="flex items-center gap-2 px-3 text-[14.5px] text-ink-3"><span className="spinner" />{busy}</span> : loading && <span className="spinner mr-3" />}
      </div>
      {open && deb.length >= 2 && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-[18px] border border-line bg-white shadow-[var(--shadow-3)]">
          {!loading && !hits.length && <p className="p-4 text-[15.5px] text-ink-3">{tr("No guide for that place yet. Try the nearest city or the island's name.", "Pas de guide pour ce lieu. Essayez la ville la plus proche ou le nom de l'île.")}</p>}
          {hits.slice(0, 7).map((h, i) => (
            <button key={h.qid} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)} onMouseEnter={() => setHi(i)} className={cx("flex w-full items-center gap-3 px-3 py-2.5 text-left", i === hi && "bg-linen")}>
              <SafeImg srcs={commonsSrcs(h.image, 330)} alt="" className="size-12 shrink-0 rounded-[10px]" fallback={<span className="grid h-full w-full place-items-center text-[20px]">{h.cc ? flag(h.cc) : "📍"}</span>} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">{h.title}</span>
                <span className="block truncate text-[14px] text-ink-3">{h.cc ? `${flag(h.cc)} ${countryName(h.cc, lang)}` : h.country}{h.kind ? ` · ${kindLabel(h.kind, lang)}` : ""}</span>
              </span>
              <span className="rounded-full bg-ink px-3 py-1 text-[14px] font-semibold text-white">{tr("Add", "Ajouter")}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================================================================== board */

function TripBoard({ trip, onEdit, onAdd, busy, onDelete }: { trip: TripPlan; onEdit: (f: (t: TripPlan) => TripPlan) => void; onAdd: (title: string) => void; busy: string | null; onDelete: () => void }) {
  const { tr, lang } = useT();
  const { s, update } = useStore();
  const { get } = useDests();
  const d = get(trip.id);
  const stops = trip.stops;
  const nights = stops.reduce((a, x) => a + x.nights, 0);
  const tripMonth = s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7;
  const months = useMemo(() => tripMonths(stops), [stops]);
  const inShort = s.shortlist.includes(trip.id);
  const total = d ? estimateTotal(d, nights, s.trip.level) : null;
  const move = (i: number, dir: -1 | 1) => onEdit((t) => { const st = [...t.stops]; const j = i + dir; if (j < 0 || j >= st.length) return t; [st[i], st[j]] = [st[j], st[i]]; return { ...t, stops: st }; });
  const setN = (i: number, n: number) => onEdit((t) => ({ ...t, stops: t.stops.map((x, k) => (k === i ? { ...x, nights: Math.max(1, Math.min(21, n)) } : x)) }));
  const drop = (i: number) => onEdit((t) => ({ ...t, stops: t.stops.filter((_, k) => k !== i) }));
  // start loading the trip page's hotels, sights and guide while they are still building
  const stopKey = stops.map((x) => x.title).join("|");
  useEffect(() => {
    if (!d || !stopKey) return;
    const t = setTimeout(() => warmTrip(d), 1800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopKey, d?.id]);

  return (
    <div className="space-y-5">
      {/* the chain: Paris -> stops -> Paris */}
      <div className="scroll-x -mx-4 flex items-stretch gap-0 px-4 pb-2 md:mx-0 md:px-0">
        <Paris label={tr("From Paris", "Depuis Paris")} hours={d?.flightHours} />
        {stops.map((x, i) => (
          <div key={x.title} className="flex items-stretch">
            {i > 0 && <Hop a={stops[i - 1]} b={x} />}
            {i === 0 && <Link2 />}
            <StopCard stop={x} i={i} n={stops.length} month={tripMonth} onNights={(n) => setN(i, n)} onMove={(dir) => move(i, dir)} onDrop={() => drop(i)} />
          </div>
        ))}
        <Link2 />
        <Paris label={tr("Home", "Retour")} hours={d ? Math.round(km(stops[stops.length - 1].snap.lat, stops[stops.length - 1].snap.lon, 49, 2.5) / 800 + 1.5) : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <TripMap stops={stops} />
        <div className="grid grid-cols-2 gap-3">
          <Stat icon="moon" label={tr("Nights", "Nuits")} big={String(nights)} small={tr(`${stops.length} stop${stops.length > 1 ? "s" : ""}`, `${stops.length} étape${stops.length > 1 ? "s" : ""}`)} />
          <Stat icon="plane" label={tr("Paris to the first stop", "Paris → 1re étape")} big={d ? hoursLabel(d.flightHours) : "…"} small={d?.direct ? tr("direct flights likely", "vols directs probables") : tr("usually one stop", "souvent une escale")} />
          <Stat icon="wallet" label={tr("For two, all in", "À deux, tout compris")} big={total ? `≈ ${fmtMoney(total, lang)}` : "…"} small={total ? (total <= s.trip.budget ? tr(`${fmtMoney(s.trip.budget - total, lang)} under budget`, `${fmtMoney(s.trip.budget - total, lang)} sous le budget`) : tr(`${fmtMoney(total - s.trip.budget, lang)} over budget`, `${fmtMoney(total - s.trip.budget, lang)} au-dessus`)) : ""} tone={total && total > s.trip.budget ? "warn" : "good"} />
          <Papers stops={stops} />
        </div>
      </div>

      <MonthGrid stops={stops} months={months} tripMonth={tripMonth} />

      <NextStop stops={stops} onAdd={onAdd} busy={busy} />

      <div className="flex flex-wrap items-center gap-2 rounded-[18px] bg-ink p-3 text-ivory">
        <input
          defaultValue={trip.name ?? ""}
          onBlur={(e) => onEdit((t) => ({ ...t, name: e.target.value.trim() || undefined }))}
          placeholder={tr("Name this trip (optional)", "Nommer ce voyage (facultatif)")}
          className="h-10 min-w-[200px] flex-1 rounded-[12px] bg-white/10 px-3 text-[15.5px] text-ivory outline-none placeholder:text-ivory/40"
        />
        <button onClick={() => update((p) => ({ ...p, shortlist: inShort ? p.shortlist.filter((x) => x !== trip.id) : [...p.shortlist, trip.id] }), inShort ? undefined : { en: `shortlisted the trip ${d?.name ?? ""}`, fr: `a sélectionné le voyage ${d?.name ?? ""}` })} className="btn bg-white/10 text-ivory hover:bg-white/20">
          <Icon name={inShort ? "check" : "heart"} size={16} /> {inShort ? tr("On our shortlist", "Dans notre sélection") : tr("Shortlist it", "Le sélectionner")}
        </button>
        <Link href={`/destinations/${trip.id}`} className="btn bg-clay-500 text-white hover:bg-clay-600">
          {tr("Open the full trip page", "Ouvrir la page du voyage")} <Icon name="arrowRight" size={16} />
        </Link>
        <button onClick={() => { if (confirmDelete(tr)) onDelete(); }} className="icon-btn text-ivory/60 hover:text-ivory" aria-label={tr("Delete this trip", "Supprimer ce voyage")}><Icon name="trash" size={16} /></button>
      </div>
    </div>
  );
}

function confirmDelete(tr: (en: string, fr: string) => string) {
  return typeof window !== "undefined" && window.confirm(tr("Delete this trip for both of you?", "Supprimer ce voyage pour vous deux ?"));
}

function Paris({ label, hours }: { label: string; hours?: number }) {
  return (
    <div className="flex w-[92px] shrink-0 flex-col items-center justify-center rounded-[18px] bg-ink p-3 text-center text-ivory">
      <Icon name="plane" size={18} className="text-clay-300" />
      <p className="mt-1.5 text-[13px] text-ivory/60">{label}</p>
      <p className="display text-[18px]">Paris</p>
      {hours != null && <p className="num mt-0.5 text-[13px] text-ivory/70">≈ {hoursLabel(hours)}</p>}
    </div>
  );
}
const Link2 = () => <div className="my-auto h-px w-5 shrink-0 border-t-2 border-dashed border-line" />;

function Hop({ a, b }: { a: TripStop; b: TripStop }) {
  const { tr } = useT();
  const h = hop(a.snap, b.snap);
  const word: Record<typeof h.mode, string> = { walk: tr("walk", "à pied"), drive: tr("drive", "route"), train: tr("train", "train"), ferry: tr("boat", "bateau"), flight: tr("flight", "vol") };
  return (
    <div className="flex w-[86px] shrink-0 flex-col items-center justify-center px-1 text-center">
      <div className="h-px w-full border-t-2 border-dashed border-clay-300" />
      <span className="-mt-3.5 grid size-7 place-items-center rounded-full bg-clay-500 text-white"><Icon name={MODE_ICON[h.mode]} size={16} /></span>
      <p className="mt-1 text-[13px] font-semibold">{word[h.mode]}</p>
      <p className="num text-[13px] text-ink-3">{h.km} km · ≈{hoursLabel(h.hours)}</p>
    </div>
  );
}

function StopCard({ stop, i, n, month, onNights, onMove, onDrop }: { stop: TripStop; i: number; n: number; month: number; onNights: (n: number) => void; onMove: (d: -1 | 1) => void; onDrop: () => void }) {
  const { tr, lang } = useT();
  const s = stop.snap;
  const c = s.climate;
  const m = month - 1;
  const score = c ? comfort(c, month, coolStop(s)) : null;
  return (
    <div className="group relative w-[232px] shrink-0 overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-1)]">
      <SafeImg srcs={commonsSrcs(s.image, 500)} alt={s.name[lang]} className="h-[120px] w-full" fallback={<span className="bg-grain-sage absolute inset-0" />} />
      <span className="num absolute top-2 left-2 grid size-7 place-items-center rounded-full bg-white text-[14.5px] font-bold">{i + 1}</span>
      <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        {i > 0 && <button onClick={() => onMove(-1)} className="grid size-7 place-items-center rounded-full bg-white/90" aria-label={tr("Earlier", "Plus tôt")}><Icon name="arrowLeft" size={16} /></button>}
        {i < n - 1 && <button onClick={() => onMove(1)} className="grid size-7 place-items-center rounded-full bg-white/90" aria-label={tr("Later", "Plus tard")}><Icon name="arrowRight" size={16} /></button>}
        <button onClick={onDrop} className="grid size-7 place-items-center rounded-full bg-white/90" aria-label={tr("Remove", "Retirer")}><Icon name="close" size={16} /></button>
      </div>
      <div className="p-3">
        <p className="display truncate text-[19px] leading-tight">{s.name[lang]}</p>
        <p className="truncate text-[13.5px] text-ink-3">{s.cc ? `${flag(s.cc)} ` : ""}{s.cc ? countryName(s.cc, lang) : s.countryName[lang]}{s.kind ? ` · ${kindLabel(s.kind, lang)}` : ""}</p>
        {c && (
          <p className="mt-2 flex items-center gap-2 text-[14px]">
            <span className={cx("rounded-full px-2 py-0.5 font-semibold", score! >= 0.78 ? "bg-sage-100 text-sage-800" : score! >= 0.62 ? "bg-ochre-50 text-[#5d4310]" : "bg-clay-100 text-clay-800")}>{MONTHS[lang][m]}</span>
            <span className="num">{Math.round(c.hi[m])}° · {c.rain[m]} mm</span>
          </p>
        )}
        <div className="mt-2.5 flex items-center justify-between rounded-[12px] bg-linen p-1">
          <button onClick={() => onNights(stop.nights - 1)} className="grid size-8 place-items-center rounded-[9px] bg-white text-[17px] font-bold" aria-label={tr("One night less", "Une nuit de moins")}>−</button>
          <span className="text-[15px] font-semibold"><span className="num">{stop.nights}</span> {tr(stop.nights > 1 ? "nights" : "night", stop.nights > 1 ? "nuits" : "nuit")}</span>
          <button onClick={() => onNights(stop.nights + 1)} className="grid size-8 place-items-center rounded-[9px] bg-white text-[17px] font-bold" aria-label={tr("One night more", "Une nuit de plus")}>+</button>
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, big, small, tone }: { icon: IconName; label: string; big: string; small?: string; tone?: "good" | "warn" }) {
  return (
    <div className="rounded-[18px] border border-line bg-white p-4">
      <p className="flex items-center gap-1.5 text-[13.5px] font-semibold tracking-wide text-ink-3 uppercase"><Icon name={icon} size={15} />{label}</p>
      <p className="display mt-1.5 text-[30px] leading-none">{big}</p>
      {small && <p className={cx("mt-1.5 text-[14px]", tone === "warn" ? "text-clay-600" : tone === "good" ? "text-sage-700" : "text-ink-3")}>{small}</p>}
    </div>
  );
}

function Papers({ stops }: { stops: TripStop[] }) {
  const { tr, lang } = useT();
  const { get } = useDests();
  const base = get("bali")!;
  const ccs = [...new Set(stops.map((s) => s.snap.cc).filter(Boolean) as string[])];
  const pseudo = ccs.map((cc) => ({ ...base, id: `cc-${cc}`, countryCode: cc, europe: false }));
  const visa = useCoupleVisa(pseudo);
  return (
    <div className="rounded-[18px] border border-line bg-white p-4">
      <p className="flex items-center gap-1.5 text-[13.5px] font-semibold tracking-wide text-ink-3 uppercase"><Icon name="passport" size={15} />{tr("Papers", "Papiers")}</p>
      <ul className="mt-2 space-y-1.5">
        {pseudo.map((p) => {
          const v = visa.get(p);
          return (
            <li key={p.countryCode} className="text-[14px]">
              <span className="font-semibold">{flag(p.countryCode)} {countryName(p.countryCode, lang)}</span>
              {v ? (
                <span className="mt-0.5 flex flex-wrap gap-1">
                  {v.people.map((x) => (
                    <span key={x.traveller.id} className="rounded-full bg-linen px-2 py-0.5">{x.traveller.name}: {VISA_SHORT[x.result.level][lang]}</span>
                  ))}
                </span>
              ) : (
                <span className="block text-ink-3">{visa.loading ? "…" : tr("Add nationalities in the account", "Ajoutez les nationalités dans le compte")}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ================================================================== map */

function TripMap({ stops }: { stops: TripStop[] }) {
  const points: MapPoint[] = stops.map((s, i) => ({ id: s.title, lat: s.snap.lat, lon: s.snap.lon, label: s.snap.name.en, number: i + 1, tone: "clay" }));
  return <MapView points={points} route maxZoom={8} className="h-[300px] w-full lg:h-full lg:min-h-[320px]" />;
}

/* ================================================================== months */

function MonthGrid({ stops, months, tripMonth }: { stops: TripStop[]; months: number[]; tripMonth: number }) {
  const { tr, lang } = useT();
  const tone = (v: number) => (v >= 0.78 ? "bg-sage-500 text-white" : v >= 0.62 ? "bg-sage-200 text-sage-900" : v >= 0.45 ? "bg-[#f1dfb5] text-[#5d4310]" : "bg-clay-200 text-clay-900");
  // best run of months for the whole trip
  const bestM = months.map((v, i) => ({ v, m: i + 1 })).sort((a, b) => b.v - a.v).slice(0, 3).map((x) => x.m).sort((a, b) => a - b);
  const yours = months[tripMonth - 1];
  const why = stops
    .map((s) => {
      const c = s.snap.climate;
      if (!c) return null;
      const i = tripMonth - 1;
      if (c.rain[i] > 120) return tr(`${s.snap.name.en} is rainy then (${c.rain[i]} mm)`, `${s.snap.name.fr} est pluvieux à ce moment (${c.rain[i]} mm)`);
      if (c.hi[i] > 31) return tr(`${s.snap.name.en} is very hot (${Math.round(c.hi[i])}°)`, `${s.snap.name.fr} est très chaud (${Math.round(c.hi[i])}°)`);
      if (c.hi[i] < 14) return tr(`${s.snap.name.en} is cold (${Math.round(c.hi[i])}°)`, `${s.snap.name.fr} est froid (${Math.round(c.hi[i])}°)`);
      return null;
    })
    .filter(Boolean);
  return (
    <div className="rounded-[20px] border border-line bg-white p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="display text-[22px]">{tr("When it works", "Quand ça marche")}</p>
        <p className="text-[15px]">
          <span className="text-ink-3">{tr("Best for this combination: ", "Idéal pour cette combinaison : ")}</span>
          <b>{bestM.map((m) => MONTHS[lang][m - 1]).join(", ")}</b>
        </p>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-1 text-center text-[13.5px]">
          <thead>
            <tr>
              <th className="w-[150px]" />
              {MONTHS[lang].map((m, i) => (
                <th key={m} className={cx("font-semibold", i + 1 === tripMonth ? "text-clay-600" : "text-ink-3")}>{m}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stops.map((s) => (
              <tr key={s.title}>
                <td className="truncate pr-2 text-left text-[14.5px] font-medium">{s.snap.name[lang]}</td>
                {Array.from({ length: 12 }, (_, i) => {
                  const c = s.snap.climate;
                  const v = c ? comfort(c, i + 1, coolStop(s.snap)) : null;
                  return (
                    <td key={i} title={c ? `${Math.round(c.hi[i])}° / ${Math.round(c.lo[i])}° · ${c.rain[i]} mm · ${c.rainDays[i]} ${tr("wet days", "jours de pluie")}` : ""} className={cx("h-9 rounded-[7px]", v == null ? "bg-linen" : tone(v), i + 1 === tripMonth && "ring-2 ring-clay-500")}>
                      {c ? <span className="num">{Math.round(c.hi[i])}°</span> : "…"}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <td className="pr-2 text-left text-[14.5px] font-bold">{tr("Whole trip", "Tout le voyage")}</td>
              {months.map((v, i) => (
                <td key={i} className={cx("h-3 rounded-full", tone(v), i + 1 === tripMonth && "ring-2 ring-clay-500")} />
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[14.5px] text-ink-2">
        <b>{tr(`Your month, ${MONTHS.en[tripMonth - 1]}: `, `Votre mois, ${MONTHS.fr[tripMonth - 1]} : `)}</b>
        {yours >= 0.78 ? tr("a great time for all of it.", "un excellent moment pour tout le voyage.") : yours >= 0.62 ? tr("good, with small compromises.", "bien, avec de petits compromis.") : tr("not ideal.", "pas idéal.")}
        {why.length > 0 && ` ${why.join(" · ")}.`}
      </p>
    </div>
  );
}

/* ================================================================== next stop */

function NextStop({ stops, onAdd, busy }: { stops: TripStop[]; onAdd: (t: string) => void; busy: string | null }) {
  const { tr, lang } = useT();
  const last = stops[stops.length - 1].snap;
  const r = last.kind === "island" ? 350 : 900;
  const { data, loading } = useFetch<{ hits: StopHit[] }>(`/api/stops/near?lat=${last.lat.toFixed(3)}&lon=${last.lon.toFixed(3)}&r=${r}`);
  const have = new Set(stops.map((s) => s.title));
  const hits = (data?.hits ?? []).filter((h) => !have.has(h.title) && km(h.lat, h.lon, last.lat, last.lon) > 25).slice(0, 10);
  if (!loading && !hits.length) return null;
  return (
    <div>
      <p className="mb-2 text-[16px] font-semibold">{tr(`Goes well after ${last.name.en}`, `Se combine bien après ${last.name.fr}`)}</p>
      <div className="scroll-x -mx-4 flex gap-3 px-4 pb-1 md:mx-0 md:px-0">
        {loading && Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-[150px] w-[180px] shrink-0 rounded-[16px]" />)}
        {hits.map((h) => {
          const hp = hop(last, { ...last, ...h, cc: h.cc, kind: h.kind });
          return (
            <button key={h.qid} onClick={() => onAdd(h.title)} disabled={!!busy} className="group relative h-[150px] w-[180px] shrink-0 overflow-hidden rounded-[16px] text-left text-white disabled:opacity-60">
              <SafeImg srcs={commonsSrcs(h.image, 330)} alt="" className="!absolute inset-0" imgClassName="group-hover:scale-105" fallback={<span className="bg-grain-sage absolute inset-0" />} />
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
              <span className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-white text-ink"><Icon name={busy === h.title ? "clock" : "plus"} size={17} /></span>
              <span className="absolute inset-x-3 bottom-2.5">
                <span className="display block truncate text-[17px] leading-tight">{h.title}</span>
                <span className="flex items-center gap-1 text-[13px] opacity-85"><Icon name={MODE_ICON[hp.mode]} size={13} /> ≈{hoursLabel(hp.hours)} · {h.cc ? countryName(h.cc, lang) : ""}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ================================================================== start */

function StartPoints({ onIdea, onPick, busy }: { onIdea: (d: (typeof ALL)[number]) => void; onPick: (title: string) => void; busy: string | null }) {
  const { tr, lang } = useT();
  const quick = ["Beijing", "Kyoto", "Santorini", "Marrakech", "Bali", "Lisbon", "Zanzibar", "Reykjavík", "Cape Town", "New York City", "Amalfi Coast", "Maldives"];
  const ideas = ALL.filter((d) => d.tier === "flagship").slice(0, 12);
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-[15.5px] font-semibold">{tr("Or start with one place", "Ou commencez par un lieu")}</p>
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <button key={q} onClick={() => onPick(q)} disabled={!!busy} className="chip">{busy === q ? "…" : q}</button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <p className="text-[15.5px] font-semibold">{tr("Or start from one of our ideas, then change anything", "Ou partez d'une de nos idées, puis changez tout")}</p>
          <Link href="/discover?s=ideas" className="text-[14.5px] font-semibold text-sage-700 hover:underline">{tr(`All ${ALL.length} ideas →`, `Les ${ALL.length} idées →`)}</Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ideas.map((d) => {
            const h = heroOf(d);
            return (
              <button key={d.id} onClick={() => onIdea(d)} disabled={!!busy} className="group relative aspect-[3/4] overflow-hidden rounded-[18px] text-left text-white disabled:opacity-60">
                <SafeImg srcs={[h ? photoUrl(h, 500) : null]} alt="" className="!absolute inset-0" imgClassName="group-hover:scale-105" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                <span className="absolute inset-x-3 bottom-3">
                  <span className="display block text-[18px] leading-tight">{lang === "fr" && d.fr?.tagline ? d.name : d.name}</span>
                  <span className="mt-0.5 block text-[13px] opacity-85">{d.guidePages.join(" → ")}</span>
                </span>
                {busy === d.name && <span className="absolute inset-0 grid place-items-center bg-black/40"><span className="spinner" /></span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
