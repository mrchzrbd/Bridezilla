"use client";

import { destQuery } from "@/lib/useDest";
import { useState } from "react";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { MONTHS, fmtMoney, useT } from "@/lib/i18n";
import { dname, hoursLabel } from "@/lib/logic";
import { useFetch } from "@/lib/useFetch";
import { LAND_PATH } from "@/data/worldLand";
import { KIT } from "@/data/travelkit";
import { DEST_AIRPORT, gcKm } from "@/data/airports";
import { Icon, type IconName } from "@/components/Icon";
import { Empty, Skeleton, cx } from "@/components/ui";
import { SourceLine } from "@/components/Trust";
import type { Option } from "@/lib/flights";
import { useTripDates } from "./decide";

interface Fare { price: number; airline: string; transfers: number; return_transfers: number; duration: number; departure_at: string; return_at: string; link: string }
interface FlightData {
  page: string;
  airport: { iata: string; name: string; lat: number | null; lon: number | null };
  airlines: number;
  destinations: number;
  options: Option[];
  fares: Fare[] | null;
  at: string;
}

const PARIS = { lat: 49.01, lon: 2.55 };
/** How fares from Paris move through the year (northern summer and Christmas peak). Used only to shape the typical range. */
const SEASON = [0.92, 0.88, 0.9, 1.0, 0.97, 1.05, 1.18, 1.15, 0.95, 0.93, 0.88, 1.1];

export const logo = (code: string | null) => (code ? `https://pics.avs.io/120/40/${code}.png` : null);

function Logo({ code, name, className }: { code: string | null; name: string; className?: string }) {
  const [bad, setBad] = useState(false);
  const src = logo(code);
  if (!src || bad) return <span className={cx("inline-flex h-6 items-center rounded-md bg-linen px-2 text-[11px] font-semibold text-ink-2", className)}>{name}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={name} title={name} onError={() => setBad(true)} className={cx("h-6 w-auto object-contain", className)} loading="lazy" />;
}

const hhmm = (h: number) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;

/* ================================================================== the section */

export function Flights({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const trip = useTripDates();
  // the couple can try other dates here without touching their trip
  const [dates, setDates] = useState<{ start: string | null; end: string | null }>({ start: trip.start, end: trip.end });
  const [cabin, setCabin] = useState<"e" | "p" | "b">("e");
  const start = dates.start ?? trip.start, end = dates.end ?? trip.end;
  const month = start ? Number(start.slice(5, 7)) : trip.month;
  const ym = start ? start.slice(0, 7) : null;
  const { data, loading, error } = useFetch<FlightData>(`/api/flights?${destQuery(d)}${ym ? `&month=${ym}` : ""}`);
  const [sel, setSel] = useState(0);
  const options = data?.options ?? [];
  const opt = options[sel] ?? options[0];
  const iata = d.airport ?? DEST_AIRPORT[d.id] ?? "";
  const place = dname(d, lang).split(/ & | et | and /)[0];

  return (
    <div className="space-y-5">
      <SearchBar d={d} iata={iata} place={place} start={start} end={end} cabin={cabin} onCabin={setCabin} onDates={(a, b) => setDates({ start: a, end: b })} tripStart={trip.start} tripEnd={trip.end} via={opt?.via?.iata} />

      {/* who flies, on a map */}
      <div className="overflow-hidden rounded-[22px] bg-ink text-ivory">
        <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="flex flex-col border-b border-ivory/10 lg:border-r lg:border-b-0">
            <div className="px-5 pt-4 pb-2">
              <p className="text-[12px] font-semibold tracking-wide text-ivory/60 uppercase">{tr("Paris to", "Paris →")} {place}</p>
              <p className="display mt-1 text-[34px] leading-none md:text-[44px]">{opt ? hhmm(opt.hours) : hoursLabel(d.flightHours)}</p>
              <p className="mt-1 text-[13px] text-ivory/70">
                {opt ? (opt.via ? tr(`one change in ${opt.via.city.en}`, `une escale à ${opt.via.city.fr}`) : tr("non-stop", "sans escale")) : d.direct ? tr("direct flights exist", "vols directs possibles") : tr("usually one stop", "souvent une escale")}
              </p>
            </div>
            <div className="relative min-h-[260px] flex-1">
              <RouteMap d={d} data={data ?? undefined} sel={opt} />
            </div>
          </div>
          <div className="flex max-h-[460px] flex-col">
            <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-2">
              <p className="text-[14px] font-semibold">{tr("Ways to fly there", "Les façons d'y aller")}</p>
              {data && <span className="text-[11.5px] text-ivory/50">{iata} · {tr(`${data.airlines} airlines`, `${data.airlines} compagnies`)}</span>}
            </div>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
              {loading && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[74px] !bg-white/10" />)}
              {!loading && (error || !options.length) && (
                <p className="px-2 py-6 text-[13.5px] text-ivory/70">
                  {tr(`Usually ${d.direct ? "direct" : "one or two changes"}, about ${hoursLabel(d.flightHours)} door to door. The searches below show every combination for your dates.`, `En général ${d.direct ? "direct" : "une ou deux escales"}, environ ${hoursLabel(d.flightHours)} porte à porte. Les recherches ci-dessous montrent toutes les combinaisons à vos dates.`)}
                </p>
              )}
              {options.map((o, i) => (
                <button
                  key={(o.via?.iata ?? "direct") + i}
                  onClick={() => setSel(i)}
                  aria-pressed={i === sel}
                  className={cx("w-full rounded-[14px] p-3 text-left transition-colors", i === sel ? "bg-ivory text-ink" : "bg-white/5 hover:bg-white/10")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold">
                      {o.via ? tr(`Via ${o.via.city.en}`, `Via ${o.via.city.fr}`) : tr("Direct from Paris", "Direct depuis Paris")}
                    </span>
                    <span className="num text-[14px] font-semibold">{hhmm(o.hours)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {o.airlines.slice(0, 4).map((a) => (
                      <span key={a.name} className={cx("inline-flex items-center rounded-md px-1.5 py-1", i === sel ? "bg-linen" : "bg-white")}>
                        <Logo code={a.code} name={a.name} className="!h-5" />
                      </span>
                    ))}
                    {i === 0 && <Badge tone="sage">{tr("Fastest", "Le plus rapide")}</Badge>}
                    {o.oneAirline && o.via && <Badge tone="ochre">{tr("One ticket", "Un seul billet")}</Badge>}
                    {o.seasonalOnly && <Badge tone="clay">{tr("Seasonal", "Saisonnier")}</Badge>}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
        {opt && <OptionDetail d={d} o={opt} iata={iata} start={start} end={end} cabin={cabin} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Fares d={d} month={month} start={start} fares={data?.fares ?? null} iata={iata} />
        <TravelDay d={d} o={opt} start={start} />
        <Landing d={d} airport={data?.airport} />
      </div>

      <FlyBetter d={d} />

      <SourceLine
        ids={["editorial"]}
        note={
          data ? (
            <>
              {tr("routes: ", "lignes : ")}
              <a href={data.page} target="_blank" rel="noreferrer" className="underline">Wikipedia, {data.airport.name}</a>
              {tr(", read live; times estimated from distance; fares are typical ranges", ", lu en direct ; durées estimées d'après la distance ; prix en fourchettes habituelles")}
              {data.fares?.length ? tr(" and live from Aviasales", " et en direct d'Aviasales") : ""}
            </>
          ) : undefined
        }
      />
    </div>
  );
}

function Badge({ tone, children }: { tone: "sage" | "ochre" | "clay"; children: React.ReactNode }) {
  const c = { sage: "bg-sage-100 text-sage-800", ochre: "bg-ochre-50 text-[#5d4310]", clay: "bg-clay-100 text-clay-800" }[tone];
  return <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", c)}>{children}</span>;
}

/* ================================================================== route map */

/** Paris, the hub and the place on a world map, with the chosen route drawn as arcs and a plane flying it. */
function RouteMap({ d, data, sel }: { d: Destination; data: FlightData | undefined; sel: Option | undefined }) {
  const dest = data?.airport.lat != null ? { lat: data.airport.lat, lon: data.airport.lon! } : { lat: d.lat, lon: d.lon };
  const hubs = (data?.options ?? []).map((o) => o.via).filter((v): v is NonNullable<Option["via"]> => !!v);
  const pts = [PARIS, dest, ...hubs];
  // frame: all points, with room, keeping a wide aspect
  let x0 = Math.min(...pts.map((p) => p.lon + 180)) - 14, x1 = Math.max(...pts.map((p) => p.lon + 180)) + 30;
  let y0 = Math.min(...pts.map((p) => 90 - p.lat)) - 12, y1 = Math.max(...pts.map((p) => 90 - p.lat)) + 12;
  const minW = 60;
  if (x1 - x0 < minW) { const c = (x0 + x1) / 2; x0 = c - minW / 2; x1 = c + minW / 2; }
  const w = x1 - x0;
  let h = y1 - y0;
  if (h < w * 0.55) { const c = (y0 + y1) / 2; h = w * 0.55; y0 = c - h / 2; y1 = c + h / 2; }
  const P = (p: { lat: number; lon: number }) => [p.lon + 180, 90 - p.lat] as const;
  const arc = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
    const [ax, ay] = P(a), [bx, by] = P(b);
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy);
    // bow the line toward the pole, like a great circle on this projection
    const bow = Math.min(len * 0.22, 18);
    const nx = -dy / (len || 1), ny = dx / (len || 1);
    const sgn = ny < 0 ? 1 : -1;
    return `M${ax},${ay} Q${(ax + bx) / 2 + nx * bow * sgn},${(ay + by) / 2 + ny * bow * sgn} ${bx},${by}`;
  };
  const route = sel ? (sel.via ? [arc(PARIS, sel.via), arc(sel.via, dest)] : [arc(PARIS, dest)]) : [arc(PARIS, dest)];
  const sw = w / 420;
  return (
    <svg viewBox={`${x0} ${y0} ${w} ${h}`} className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Route map">
      <path d={LAND_PATH} fill="rgba(255,255,255,0.09)" stroke="rgba(255,255,255,0.14)" strokeWidth={sw * 0.6} />
      {/* every hub, faint */}
      {hubs.map((hb) => (
        <path key={hb.iata} d={`${arc(PARIS, hb)} ${arc(hb, dest).replace(/^M[^Q]*/, "L" + P(hb).join(","))}`} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={sw * 1.4} />
      ))}
      {route.map((r, i) => (
        <path key={r + i} d={r} fill="none" stroke="#e0a283" strokeWidth={sw * 3} strokeLinecap="round" pathLength={100} strokeDasharray="2.2 1.6" className="route-dash" />
      ))}
      {route.length > 0 && (
        <g>
          <circle r={sw * 6} fill="#fff">
            <animateMotion dur={`${route.length * 3.2}s`} repeatCount="indefinite" path={route.join(" ").replace(/ M/g, " L")} />
          </circle>
        </g>
      )}
      {[
        { p: PARIS, l: "Paris", big: true },
        ...(sel?.via ? [{ p: sel.via, l: sel.via.city.en, big: false }] : []),
        { p: dest, l: data?.airport.iata ?? d.name, big: true },
      ].map(({ p, l, big }) => {
        const [x, y] = P(p);
        return (
          <g key={l}>
            <circle cx={x} cy={y} r={sw * (big ? 9 : 7)} fill={big ? "#e0a283" : "#fff"} stroke="#1f2420" strokeWidth={sw * 2.5} />
            <text x={x + sw * 13} y={y + sw * 5} fontSize={sw * 17} fill="#fff" fontWeight={600} style={{ paintOrder: "stroke" }} stroke="#1f2420" strokeWidth={sw * 4}>{l}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ================================================================== chosen option */

function OptionDetail({ d, o, iata, start, end, cabin }: { d: Destination; o: Option; iata: string; start: string | null; end: string | null; cabin: Cabin }) {
  const { tr, lang } = useT();
  const fmtD = (iso: string) => new Date(iso + "T12:00").toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short" });
  const main = o.oneAirline ?? o.airlines[0]?.name;
  const code = o.airlines.find((a) => a.name === main)?.code;
  const gf = googleFlights({ iata, start, end, cabin, lang, airline: main, via: o.via?.iata ?? null, nonstop: !o.via });
  const ymd = (x: string) => x.slice(2).replace(/-/g, "");
  const sky = `https://www.skyscanner.fr/transport/vols/par/${iata.toLowerCase()}/${start && end ? `${ymd(start)}/${ymd(end)}/` : ""}?adultsv2=2&cabinclass=economy${o.via ? "" : "&preferdirects=true"}`;
  const kayak = `https://www.kayak.fr/flights/PAR-${iata}${start && end ? `/${start}/${end}` : ""}/2adults?sort=bestflight_a${code ? `&fs=airlines=${code}` : ""}${o.via ? `;layoverair=${o.via.iata}` : ";stops=0"}`;
  const kiwi = `https://www.kiwi.com/fr/search/results/paris-france/${iata.toLowerCase()}/${start ?? "anytime"}/${end ?? "no-return"}?adults=2`;
  return (
    <div className="grid gap-4 border-t border-ivory/10 p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
        {o.legs.map((l, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11.5px] text-ivory/70">{tr("change", "escale")} ~{o.legs[0].km < 2500 && o.legs[1].km < 2500 ? "1 h 30" : "2 h"}</span>}
            <span className="font-semibold">{l.from}</span>
            <span className="text-ivory/50">→</span>
            <span className="font-semibold">{l.to}</span>
            <span className="num text-ivory/60">{hhmm(l.hours)}</span>
          </span>
        ))}
        {o.via && o.firstLeg.length > 0 && (
          <span className="w-full text-[12px] text-ivory/60">
            {tr("Paris to", "Paris →")} {o.via.city[lang]} : {o.firstLeg.map((a) => a.name).join(", ")}
            {o.oneAirline ? tr(` · ${o.oneAirline} sells both legs on one ticket, bags go straight through`, ` · ${o.oneAirline} vend les deux vols sur un billet, bagages enregistrés jusqu'au bout`) : ""}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={gf} target="_blank" rel="noreferrer" className="btn btn-sm bg-clay-500 text-white hover:bg-clay-600">
          <Icon name="plane" size={15} /> Google Flights{start && end ? ` · ${fmtD(start)} → ${fmtD(end)}` : ""}
        </a>
        <a href={sky} target="_blank" rel="noreferrer" className="btn btn-sm bg-white/10 text-ivory hover:bg-white/20">Skyscanner</a>
        <a href={kayak} target="_blank" rel="noreferrer" className="btn btn-sm bg-white/10 text-ivory hover:bg-white/20">Kayak</a>
        <a href={kiwi} target="_blank" rel="noreferrer" className="btn btn-sm bg-white/10 text-ivory hover:bg-white/20">Kiwi</a>
      </div>
    </div>
  );
}

/* ================================================================== search bar */

type Cabin = "e" | "p" | "b";
const CABIN_Q: Record<Cabin, string> = { e: "", p: " premium economy", b: " business class" };

/** A Google Flights search for exactly these dates, two adults, in euros. */
function googleFlights({ iata, start, end, cabin, lang, airline, via, nonstop }: { iata: string; start: string | null; end: string | null; cabin: Cabin; lang: string; airline?: string | null; via?: string | null; nonstop?: boolean }) {
  const q = `Flights from Paris to ${iata}${start ? ` on ${start}` : ""}${end ? ` through ${end}` : ""}${CABIN_Q[cabin]}${airline ? ` on ${airline}` : ""}${via ? ` via ${via}` : nonstop ? " nonstop" : ""}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&curr=EUR&hl=${lang}&gl=FR`;
}

function SearchBar({ d, iata, place, start, end, cabin, onCabin, onDates, tripStart, tripEnd, via }: {
  d: Destination; iata: string; place: string; start: string | null; end: string | null; cabin: Cabin;
  onCabin: (c: Cabin) => void; onDates: (a: string | null, b: string | null) => void; tripStart: string | null; tripEnd: string | null; via?: string;
}) {
  const { tr, lang } = useT();
  const { update } = useStore();
  const nights = start && end ? Math.round((new Date(end + "T12:00").getTime() - new Date(start + "T12:00").getTime()) / 86400000) : null;
  const changed = start !== tripStart || end !== tripEnd;
  const gf = googleFlights({ iata, start, end, cabin, lang });
  const ymd = (x: string) => x.slice(2).replace(/-/g, "");
  const sky = `https://www.skyscanner.fr/transport/vols/par/${iata.toLowerCase()}/${start && end ? `${ymd(start)}/${ymd(end)}/` : ""}?adultsv2=2&cabinclass=${cabin === "b" ? "business" : cabin === "p" ? "premiumeconomy" : "economy"}`;
  const kayak = `https://www.kayak.fr/flights/PAR-${iata}${start && end ? `/${start}/${end}` : ""}/2adults${cabin === "b" ? "/business" : cabin === "p" ? "/premium" : ""}?sort=bestflight_a`;
  const shift = (days: number) => {
    if (!start || !end) return;
    const f = (x: string) => new Date(new Date(x + "T12:00").getTime() + days * 86400000).toISOString().slice(0, 10);
    onDates(f(start), f(end));
  };
  return (
    <div className="rounded-[20px] border border-line bg-white p-3 shadow-[var(--shadow-1)] md:p-4">
      <div className="grid gap-2 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto_auto] md:items-end">
        <div className="flex items-center gap-2 rounded-[14px] bg-linen px-3 py-2.5">
          <span className="text-[15px] font-bold">PAR</span>
          <Icon name="plane" size={15} className="text-clay-500" />
          <span className="text-[15px] font-bold">{iata}</span>
          <span className="truncate text-[12.5px] text-ink-3">{place}</span>
        </div>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-ink-3">{tr("Leave", "Aller")}</span>
          <input type="date" className="field !py-2" value={start ?? ""} onChange={(e) => onDates(e.target.value || null, end)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11.5px] font-semibold text-ink-3">{tr("Come back", "Retour")}{nights != null && nights > 0 ? <span className="font-normal"> · {tr(`${nights} nights`, `${nights} nuits`)}</span> : null}</span>
          <input type="date" className="field !py-2" min={start ?? undefined} value={end ?? ""} onChange={(e) => onDates(start, e.target.value || null)} />
        </label>
        <div className="flex gap-1 rounded-[12px] bg-linen p-1" role="group" aria-label={tr("Cabin", "Classe")}>
          {([["e", tr("Economy", "Éco")], ["p", tr("Premium", "Premium")], ["b", tr("Business", "Affaires")]] as const).map(([k, l]) => (
            <button key={k} onClick={() => onCabin(k)} aria-pressed={cabin === k} className={cx("rounded-[9px] px-2.5 py-1.5 text-[12.5px] font-semibold", cabin === k ? "bg-white shadow-sm" : "text-ink-3")}>{l}</button>
          ))}
        </div>
        <a href={gf} target="_blank" rel="noreferrer" className="btn bg-clay-500 text-white hover:bg-clay-600">
          <Icon name="search" size={16} /> {tr("See prices on Google Flights", "Voir les prix sur Google Flights")}
        </a>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
        <span className="text-ink-3">{tr("Return · prices in € · set 2 adults on the next page", "Aller-retour · prix en € · indiquez 2 adultes sur la page suivante")}</span>
        <span className="flex gap-1">
          <button onClick={() => shift(-1)} className="rounded-full bg-linen px-2 py-0.5 font-semibold" title={tr("Leave a day earlier", "Partir un jour plus tôt")}>−1 {tr("day", "j")}</button>
          <button onClick={() => shift(1)} className="rounded-full bg-linen px-2 py-0.5 font-semibold" title={tr("Leave a day later", "Partir un jour plus tard")}>+1 {tr("day", "j")}</button>
        </span>
        {changed && tripStart && <button onClick={() => onDates(tripStart, tripEnd)} className="font-semibold text-ink-2 underline">{tr("Back to our dates", "Revenir à nos dates")}</button>}
        {changed && start && nights != null && nights > 0 && (
          <button onClick={() => update((p) => ({ ...p, trip: { ...p.trip, start, nights } }))} className="font-semibold text-clay-600 underline">{tr("Make these our trip dates", "En faire nos dates de voyage")}</button>
        )}
        <span className="ml-auto flex gap-1.5">
          <span className="text-ink-4">{tr("Compare on", "Comparer sur")}</span>
          <a href={sky} target="_blank" rel="noreferrer" className="font-semibold underline">Skyscanner</a>
          <a href={kayak} target="_blank" rel="noreferrer" className="font-semibold underline">Kayak</a>
        </span>
      </div>
    </div>
  );
}

/* ================================================================== fares */

function Fares({ d, month, start, fares, iata }: { d: Destination; month: number; start: string | null; fares: Fare[] | null; iata: string }) {
  const { tr, lang } = useT();
  const [lo, hi] = d.flightCost;
  const min = Math.min(...SEASON), max = Math.max(...SEASON);
  const at = (m: number) => Math.round((lo + ((SEASON[m - 1] - min) / (max - min)) * (hi - lo)) / 10) * 10;
  const long = d.flightHours >= 6;
  const window = start
    ? (() => {
        const t = new Date(start + "T12:00").getTime();
        const a = new Date(t - (long ? 6 : 3) * 30 * 86400000), b = new Date(t - (long ? 2 : 1) * 30 * 86400000);
        const f = (x: Date) => x.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { month: "long", year: "numeric" });
        return `${f(a)} → ${f(b)}`;
      })()
    : null;
  const cheapest = fares?.[0];
  return (
    <div className="card flex flex-col p-5">
      <p className="flex items-center gap-2 text-[14px] font-semibold"><Icon name="euro" size={16} className="text-sage-600" />{tr("What flights cost", "Ce que coûtent les vols")}</p>
      {cheapest ? (
        <div className="mt-3">
          <p className="display num text-[34px] leading-none">{fmtMoney(cheapest.price, lang)}</p>
          <p className="mt-1 text-[12.5px] text-ink-3">{tr("cheapest return found lately, per person", "aller-retour le moins cher vu récemment, par personne")} · {cheapest.airline} · {cheapest.transfers === 0 ? tr("direct", "direct") : tr(`${cheapest.transfers} stop`, `${cheapest.transfers} escale`)}</p>
          <ul className="mt-3 space-y-1 text-[12.5px]">
            {fares!.slice(1, 5).map((f) => (
              <li key={f.link} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2"><Logo code={f.airline} name={f.airline} className="!h-4" />{f.departure_at.slice(5, 10)} → {f.return_at?.slice(5, 10)}</span>
                <a href={`https://www.aviasales.com${f.link}`} target="_blank" rel="noreferrer" className="num font-semibold underline">{fmtMoney(f.price, lang)}</a>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-3">
          <p className="display num text-[30px] leading-none">{fmtMoney(lo, lang)} – {fmtMoney(hi, lang)}</p>
          <p className="mt-1 text-[12.5px] text-ink-3">{tr("usual economy return per person; summer sits high", "aller-retour éco habituel par personne ; l'été est en haut")}</p>
        </div>
      )}
      <div className="mt-4 flex h-[88px] items-end gap-1">
        {SEASON.map((_, i) => {
          const m = i + 1, v = at(m);
          return (
            <div key={m} className="group relative flex flex-1 flex-col items-center gap-1">
              <span className="pointer-events-none absolute -top-5 hidden rounded bg-ink px-1 text-[10px] whitespace-nowrap text-ivory group-hover:block">{fmtMoney(v, lang)}</span>
              <span className={cx("w-full rounded-t-[4px] transition-colors", m === month ? "bg-clay-500" : "bg-sand group-hover:bg-sage-300")} style={{ height: `${20 + ((v - lo) / Math.max(1, hi - lo)) * 60}px` }} />
              <span className={cx("text-[10px] capitalize", m === month ? "font-semibold text-clay-600" : "text-ink-3")}>{MONTHS[lang][i].slice(0, 1)}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] text-ink-3">{tr("Typical pattern through the year, your month in clay", "Tendance habituelle sur l'année, votre mois en terracotta")}</p>
      <div className="mt-auto space-y-2 border-t border-line pt-3 text-[13px]">
        {window && <p><span className="font-semibold">{tr("Best time to book: ", "Meilleur moment pour réserver : ")}</span>{window}</p>}
        <p className="text-ink-3">{tr("Turn on Google Flights price tracking for your dates: it emails you when fares drop.", "Activez le suivi des prix Google Flights à vos dates : un e-mail quand les prix baissent.")}</p>
      </div>
    </div>
  );
}

/* ================================================================== the day itself */

function TravelDay({ d, o, start }: { d: Destination; o: Option | undefined; start: string | null }) {
  const { tr, lang } = useT();
  const hours = o?.hours ?? d.flightHours;
  // Gulf and Asian hubs mostly leave Paris in the evening; European and direct flights in the morning
  const evening = !!o?.via && ["DOH", "DXB", "AUH", "IST", "SIN", "BKK", "HKG", "KUL", "ADD", "NBO"].includes(o.via.iata) || (!o?.via && hours > 9);
  const dep = evening ? 21.5 : 10;
  const day0 = start ? new Date(start + "T12:00") : null;
  const arrLocal = dep + hours + d.timeDiff;
  const plus = Math.floor(arrLocal / 24);
  const arrH = ((arrLocal % 24) + 24) % 24;
  const t = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}`;
  const dayName = (offset: number) => (day0 ? new Date(day0.getTime() + offset * 86400000).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { weekday: "short", day: "numeric", month: "short" }) : offset ? tr(`day ${offset + 1}`, `jour ${offset + 1}`) : tr("day 1", "jour 1"));
  const east = d.timeDiff > 0;
  const steps: { icon: IconName; when: string; text: string }[] = [
    { icon: "suitcase", when: `${dayName(0)} · ${t(dep - 3)}`, text: tr("At CDG, 3 h before: bag drop and security", "À CDG, 3 h avant : dépose bagages et sécurité") },
    { icon: "plane", when: `${dayName(0)} · ${t(dep)}`, text: tr("Take off from Paris", "Décollage de Paris") },
    ...(o?.via ? [{ icon: "clock" as IconName, when: tr(`in ${o.via.city.en}`, `à ${o.via.city.fr}`), text: tr("Stretch, shower in a lounge, refill water", "Se dégourdir, douche au salon, remplir les gourdes") }] : []),
    { icon: "pin", when: `${dayName(plus)} · ${t(arrH)} ${tr("local", "heure locale")}`, text: tr(`Land in ${d.name.split(" & ")[0]}`, `Atterrissage à ${dname(d, "fr").split(" & ")[0]}`) },
  ];
  return (
    <div className="card p-5">
      <p className="flex items-center gap-2 text-[14px] font-semibold"><Icon name="clock" size={16} className="text-sage-600" />{tr("Your travel day", "Votre jour de voyage")}</p>
      <ol className="relative mt-4 space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[13px] before:w-px before:bg-line">
        {steps.map((s, i) => (
          <li key={i} className="relative flex gap-3">
            <span className={cx("z-10 grid size-7 shrink-0 place-items-center rounded-full", i === steps.length - 1 ? "bg-clay-500 text-white" : "bg-linen text-ink-2")}><Icon name={s.icon} size={14} /></span>
            <span>
              <span className="num block text-[12px] font-semibold text-ink-3 capitalize">{s.when}</span>
              <span className="text-[13.5px]">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-[12px] bg-sage-50 p-3 text-[12.5px] text-sage-800">
        {Math.abs(d.timeDiff) < 3
          ? tr("Hardly any jet lag: enjoy the first evening.", "Presque pas de décalage : profitez du premier soir.")
          : east
            ? tr(`Flying east, ${Math.abs(d.timeDiff)} h ahead: sleep on the long leg, get daylight on arrival, keep day 1 light.`, `Vers l'est, ${Math.abs(d.timeDiff)} h d'avance : dormez sur le long vol, prenez le soleil à l'arrivée, journée 1 légère.`)
            : tr(`Flying west, ${Math.abs(d.timeDiff)} h behind: stay awake until 9 pm local the first night.`, `Vers l'ouest, ${Math.abs(d.timeDiff)} h de retard : tenez jusqu'à 21 h heure locale le premier soir.`)}
      </div>
      <p className="mt-2 text-[11px] text-ink-3">{tr("Typical departure times; your tickets have the real ones.", "Horaires habituels ; vos billets ont les vrais.")}</p>
    </div>
  );
}

/* ================================================================== landing */

function Landing({ d, airport }: { d: Destination; airport: FlightData["airport"] | undefined }) {
  const { tr } = useT();
  const kit = KIT[d.countryCode];
  const to: [number, number] = d.photoAt ?? [d.lat, d.lon];
  const km = airport?.lat != null ? Math.round(gcKm([airport.lat, airport.lon!], to) * 1.3) : null;
  const mins = km != null ? Math.round((km / 45) * 60 + 15) : null;
  const far = km != null && km > 220;
  return (
    <div className="card flex flex-col p-5">
      <p className="flex items-center gap-2 text-[14px] font-semibold"><Icon name="car" size={16} className="text-sage-600" />{tr("Landing and getting to the hotel", "Atterrir et rejoindre l'hôtel")}</p>
      {airport ? (
        <>
          <p className="mt-3 text-[13px] text-ink-3">{airport.name} ({airport.iata})</p>
          <div className="mt-2 flex items-end gap-6">
            <div><p className="display num text-[30px] leading-none">{km} km</p><p className="text-[12px] text-ink-3">{tr("by road, roughly", "par la route, environ")}</p></div>
            <div><p className="display num text-[30px] leading-none">{far ? "✈︎ / ⛴" : mins! >= 60 ? `${Math.floor(mins! / 60)} h ${String(mins! % 60).padStart(2, "0")}` : `${mins} min`}</p><p className="text-[12px] text-ink-3">{far ? tr("short flight or ferry", "petit vol ou ferry") : tr("by car or taxi", "en voiture ou taxi")}</p></div>
          </div>
        </>
      ) : (
        <Skeleton className="mt-3 h-14" />
      )}
      {kit && (
        <div className="mt-4">
          <p className="text-[12px] font-semibold text-ink-3">{tr("What locals use", "Ce qu'utilisent les locaux")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">{kit.rides.map((r) => <span key={r} className="chip !py-1 text-[12.5px]">{r}</span>)}</div>
        </div>
      )}
      <ul className="mt-auto space-y-1.5 border-t border-line pt-3 text-[12.5px] text-ink-2">
        <li className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-sage-600" />{tr("Book the hotel's pickup for the first night: after a long flight, one less thing.", "Réservez le transfert de l'hôtel le premier soir : après un long vol, un souci de moins.")}</li>
        <li className="flex gap-2"><Icon name="check" size={14} className="mt-0.5 shrink-0 text-sage-600" />{tr("Only take taxis from the official rank or the app.", "Taxis seulement à la station officielle ou via l'appli.")}</li>
      </ul>
    </div>
  );
}

/* ================================================================== fly better */

function FlyBetter({ d }: { d: Destination }) {
  const { tr } = useT();
  const long = d.flightHours >= 8;
  const tips: { icon: IconName; t: string; b: string }[] = [
    { icon: "ring", t: tr("Say it's your honeymoon", "Dites que c'est votre lune de miel"), b: tr("Add it to the booking and say it at check-in: seats together, sometimes a glass of champagne or an upgrade.", "Notez-le à la réservation et dites-le à l'enregistrement : places côte à côte, parfois une coupe ou un surclassement.") },
    { icon: "users", t: tr("Seats side by side", "Places côte à côte"), b: long ? tr("On a 3-3-3 plane, take the 2 window seats in the last rows where it narrows: no stranger to climb over.", "Dans un avion 3-3-3, prenez les 2 sièges hublot des dernières rangées où ça rétrécit : personne à enjamber.") : tr("Pick them when you book; basic fares assign seats at random.", "Choisissez-les à la réservation : les tarifs basiques les attribuent au hasard.") },
    { icon: "suitcase", t: tr("One checked bag each", "Un bagage en soute chacun"), b: tr("Compare fares with bags included; a cheap fare plus two bags often costs more.", "Comparez avec bagages inclus : un tarif bas plus deux bagages coûte souvent plus.") },
    { icon: "sparkle", t: long ? tr("A lounge on the way", "Un salon en escale") : tr("Fly early, arrive for lunch", "Partir tôt, arriver pour déjeuner"), b: long ? tr("A day pass (about 35–60 € each) means a shower and a real meal between flights.", "Un pass (environ 35 à 60 € chacun) : douche et vrai repas entre deux vols.") : tr("A morning flight gives you a full first afternoon there.", "Un vol du matin vous donne tout le premier après-midi sur place.") },
  ];
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="rounded-[16px] bg-linen/70 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-1 text-[12.5px] font-semibold text-ink-3">{tr("Fly better", "Voler mieux")}</span>
        {tips.map((x, i) => (
          <button key={x.t} onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", open === i ? "bg-ink text-white" : "bg-white hover:bg-white/70")}>
            <Icon name={x.icon} size={14} className={open === i ? "text-clay-300" : "text-clay-600"} />{x.t}
          </button>
        ))}
      </div>
      {open != null && <p className="mt-2.5 px-1 text-[13.5px] text-ink-2">{tips[open].b}</p>}
    </div>
  );
}

export function useFlightOptions(d: Destination) {
  const { start } = useTripDates();
  const ym = start ? start.slice(0, 7) : null;
  return useFetch<FlightData>(`/api/flights?${destQuery(d)}${ym ? `&month=${ym}` : ""}`);
}

