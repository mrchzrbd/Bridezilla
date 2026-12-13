"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { byId } from "@/data/destinations";
import { VIBE_LABELS, type Destination, type Level, type Vibe } from "@/data/types";
import {
  estimateTotal, eur, flightPerPerson, hoursLabel, monthRating, MONTHS, MONTHS_LONG, similar, timeDiffLabel, type LikeBut,
} from "@/lib/logic";
import { tripMonth, useStore, type Vote, type Who } from "@/lib/store";
import { useFetch } from "@/lib/useFetch";
import type { Listing, ListingKind } from "@/lib/wikivoyage";
import { Avatar, Crumbs, Empty, Heart, Photo, PopNumber, Segmented, SourceNote, Tip } from "@/components/ui";
import { DestinationCard } from "@/components/DestinationCard";
import { Sprig, VibeIcon } from "@/components/Botanical";
import { VisaCell, type VisaData } from "@/components/Visa";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "when", label: "When to go" },
  { id: "budget", label: "Budget" },
  { id: "getting", label: "Getting there" },
  { id: "practical", label: "Visa & practical" },
  { id: "see", label: "See & do" },
  { id: "eat", label: "Eat & drink" },
  { id: "sleep", label: "Stay" },
  { id: "buy", label: "Shopping" },
  { id: "nearby", label: "Nearby map spots" },
  { id: "similar", label: "Like this, but..." },
] as const;
type Tab = (typeof TABS)[number]["id"];

const COUNTRY_GUIDE: Record<string, string> = { "United States": "United States of America" };

export function Guide({ id }: { id: string }) {
  const d = byId(id)!;
  const [tab, setTab] = useState<Tab>("overview");
  const { state, vote } = useStore();
  const myVote = state.votes[d.id]?.[state.active];

  return (
    <article className="space-y-6">
      <Crumbs items={[{ label: "Explore", href: "/explore" }, { label: d.region, href: `/explore?q=${encodeURIComponent(d.region)}` }, { label: d.country }, { label: d.name }]} />

      <header className="card relative overflow-hidden">
        <Photo title={d.wiki} alt={d.name} className="h-64 md:h-96" />
        <div className="fade-bottom absolute inset-x-0 bottom-0 h-2/3" />
        <div className="absolute right-4 top-4"><Heart id={`dest:${d.id}`} item={{ label: d.name, kind: "destination", href: `/destinations/${d.id}` }} /></div>
        <div className="absolute inset-x-0 bottom-0 p-6 text-white md:p-8">
          <p className="label !text-white/85">{d.region} · {d.country}</p>
          <h1 className="script text-5xl leading-tight md:text-7xl">{d.name}</h1>
          <p className="mt-1 max-w-2xl text-lg text-white/90">{d.tagline}</p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <span className="label">Your vote, {state.profiles[state.active].name}</span>
        {(["yes", "maybe", "no"] as Vote[]).map((v) => (
          <button key={v} className="chip" aria-pressed={myVote === v} onClick={() => vote(d.id, v)}>
            {v === "yes" ? "Yes please" : v === "maybe" ? "Maybe" : "Not for us"}
          </button>
        ))}
        {state.active === "cedric" && (
          <button className="chip" onClick={() => vote(d.id, state.votes[d.id]?.sarah ?? "yes")}>Yes, my love</button>
        )}
        <div className="ml-auto flex items-center gap-2 text-sm text-muted">
          {(["sarah", "cedric"] as Who[]).map((w) => state.votes[d.id]?.[w] && (
            <span key={w} className="flex items-center gap-1"><Avatar who={w} small /> {state.votes[d.id]?.[w]}</span>
          ))}
        </div>
      </div>

      <nav aria-label="Guide sections" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} className="chip" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </nav>

      <div key={tab} className="animate-rise">
        {tab === "overview" && <Overview d={d} go={setTab} />}
        {tab === "when" && <When d={d} />}
        {tab === "budget" && <Budget d={d} />}
        {tab === "getting" && <Getting d={d} />}
        {tab === "practical" && <Practical d={d} />}
        {tab === "see" && <Listings d={d} kinds={["see", "do"]} extra={d.activities} extraTitle="Signature experiences" />}
        {tab === "eat" && <Listings d={d} kinds={["eat", "drink"]} extra={d.foods} extraTitle="Must-try" />}
        {tab === "sleep" && <Listings d={d} kinds={["sleep"]} extra={d.stayTypes} extraTitle="Stay styles here" />}
        {tab === "buy" && <Listings d={d} kinds={["buy"]} extra={d.shopping} extraTitle="Known for" />}
        {tab === "nearby" && <Nearby d={d} />}
        {tab === "similar" && <Similar d={d} />}
      </div>
    </article>
  );
}

function Overview({ d, go }: { d: Destination; go: (t: Tab) => void }) {
  const { data } = useFetch<{ extract: string; page: string }>(`/api/photo?title=${encodeURIComponent(d.wiki)}`);
  const vibes = (Object.entries(d.vibes) as [Vibe, number][]).sort((a, b) => b[1] - a[1]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <section className="card p-6">
          <p className="text-lg leading-relaxed">{d.description}</p>
          <blockquote className="hang-quote mt-5 border-l-2 border-terra-300 pl-4 text-terra-700">
            &ldquo;{d.romance}&rdquo;
          </blockquote>
          {data?.extract && (
            <>
              <p className="mt-5 text-muted">{data.extract}</p>
              <SourceNote>Live summary from <a className="underline" href={data.page} target="_blank" rel="noreferrer">Wikipedia</a></SourceNote>
            </>
          )}
        </section>
        <section className="card p-6">
          <h2 className="script mb-3 text-3xl text-terra-500">Highlights</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {d.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2">
                <Sprig className="mt-1 w-8 shrink-0 text-sage-500" /> <span>{h}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={() => go("see")}>Everything to see and do</button>
            <button className="btn btn-ghost" onClick={() => go("eat")}>Where to eat</button>
            <button className="btn btn-ghost" onClick={() => go("sleep")}>Where to stay</button>
          </div>
        </section>
        {d.watchOut.length > 0 && (
          <section className="card border-terra-200 bg-terra-50 p-6">
            <h2 className="label !text-terra-700">Good to know before you fall in love</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">{d.watchOut.map((w) => <li key={w}>{w}</li>)}</ul>
          </section>
        )}
      </div>
      <aside className="space-y-4">
        <div className="card p-5">
          <p className="label mb-3">Vibe check</p>
          <ul className="space-y-2.5">
            {vibes.map(([v, n]) => (
              <li key={v} className="flex items-center gap-3">
                <VibeIcon vibe={v} className="h-5 w-5 shrink-0 text-sage-600" />
                <span className="w-32 text-sm">{VIBE_LABELS[v]}</span>
                <span className="h-2 flex-1 rounded-full bg-sage-100">
                  <span className="block h-2 rounded-full bg-sage-500" style={{ width: `${n * 20}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card space-y-3 p-5 text-sm">
          <p className="label">At a glance</p>
          <Row k="Best months" v={[...d.bestMonths].sort((a, b) => a - b).map((m) => MONTHS[m - 1]).join(", ")} />
          <Row k="Ideal stay" v={`${d.idealNights[0]} to ${d.idealNights[1]} nights`} />
          <Row k="Flight from Paris" v={`${hoursLabel(d.flightHours)}, ${d.direct ? "direct" : "with a stop"}`} />
          <Row k="Time" v={timeDiffLabel(d.timeDiff)} />
          <Row k="Per day for two" v={`${eur(d.dailyCost.budget)} to ${eur(d.dailyCost.luxury)}`} />
          <Row k="Currency" v={d.currency} />
        </div>
        <LiveWeather d={d} />
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-sage-100 pb-2 last:border-0">
      <span className="text-muted">{k}</span>
      <span className="text-right">{v}</span>
    </div>
  );
}

const WMO: Record<number, string> = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Fog", 51: "Drizzle", 53: "Drizzle", 55: "Drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Snow", 73: "Snow", 75: "Heavy snow", 80: "Showers", 81: "Showers", 82: "Storms", 95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm",
};

function LiveWeather({ d }: { d: Destination }) {
  const { data, loading, error } = useFetch<{ current?: { temperature_2m: number; weather_code: number }; daily: { time: string[]; temperature_2m_max: number[]; weather_code: number[] } }>(
    `/api/forecast?lat=${d.lat}&lon=${d.lon}`,
  );
  return (
    <div className="card p-5">
      <p className="label mb-2">Right now in {d.name.split(" ")[0]}</p>
      {loading && <div className="skeleton h-16 rounded-xl" />}
      {error && <p className="text-sm text-muted">The weather service is napping. Try again soon.</p>}
      {data?.current && (
        <>
          <p className="text-3xl font-medium tabular">{Math.round(data.current.temperature_2m)}°C <span className="text-base font-normal text-muted">{WMO[data.current.weather_code] ?? ""}</span></p>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs">
            {data.daily.time.map((t, i) => (
              <div key={t}>
                <div className="text-muted">{new Date(t).toLocaleDateString("en-GB", { weekday: "short" }).slice(0, 2)}</div>
                <div className="tabular">{Math.round(data.daily.temperature_2m_max[i])}°</div>
              </div>
            ))}
          </div>
          <SourceNote>Live forecast, Open-Meteo</SourceNote>
        </>
      )}
    </div>
  );
}

interface Climate { period: string; months: { month: number; high: number | null; low: number | null; rainMm: number; rainDays: number; sunHours: number | null; sea: number | null }[] }

export function ClimateChart({ d, highlight }: { d: Destination; highlight?: number | null }) {
  const beachy = (d.vibes.beach ?? 0) >= 3;
  const { data, loading, error } = useFetch<Climate>(`/api/climate?lat=${d.lat}&lon=${d.lon}${beachy ? "&sea=1" : ""}`);
  if (loading) return <div className="skeleton h-72 rounded-3xl" />;
  if (error || !data) return <p className="text-muted">Climate history is unavailable right now. The ratings above still apply.</p>;
  const W = 720, H = 240, pad = 32, bw = (W - pad * 2) / 12;
  const temps = data.months.flatMap((m) => [m.high ?? 0, m.low ?? 0, m.sea ?? 0]);
  const tMax = Math.max(35, ...temps), tMin = Math.min(0, ...temps);
  const rMax = Math.max(150, ...data.months.map((m) => m.rainMm));
  const y = (t: number) => pad + (1 - (t - tMin) / (tMax - tMin)) * (H - pad * 2);
  const line = (key: "high" | "low" | "sea") =>
    data.months.map((m, i) => (m[key] == null ? null : `${pad + bw * i + bw / 2},${y(m[key]!)}`)).filter(Boolean).join(" ");
  return (
    <div className="card p-5">
      <svg viewBox={`0 0 ${W} ${H + 24}`} className="w-full" role="img" aria-label={`Monthly temperature and rain in ${d.name}`}>
        {data.months.map((m, i) => {
          const r = monthRating(d, m.month);
          return (
            <g key={m.month}>
              <rect x={pad + bw * i + 2} y={pad - 8} width={bw - 4} height={H - pad * 2 + 16} rx="8"
                fill={r === "great" ? "var(--color-sage-100)" : r === "fine" ? "var(--color-sage-50)" : "transparent"}
                stroke={highlight === m.month ? "var(--color-terra-400)" : "none"} strokeWidth="2" />
              <rect x={pad + bw * i + bw * 0.3} width={bw * 0.4} y={H - pad - (m.rainMm / rMax) * (H - pad * 2) * 0.6} height={(m.rainMm / rMax) * (H - pad * 2) * 0.6} rx="3" fill="var(--color-sage-300)" />
              <text x={pad + bw * i + bw / 2} y={H + 4} textAnchor="middle" fontSize="12" fill="var(--color-muted)">{MONTHS[i]}</text>
            </g>
          );
        })}
        <polyline points={line("high")} fill="none" stroke="var(--color-terra-500)" strokeWidth="2.5" />
        <polyline points={line("low")} fill="none" stroke="var(--color-terra-300)" strokeWidth="2" strokeDasharray="4 4" />
        {beachy && <polyline points={line("sea")} fill="none" stroke="var(--color-sage-600)" strokeWidth="2.5" />}
        {data.months.map((m, i) => m.high != null && (
          <text key={i} x={pad + bw * i + bw / 2} y={y(m.high) - 8} textAnchor="middle" fontSize="11" fill="var(--color-terra-700)">{Math.round(m.high)}°</text>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1"><span className="h-0.5 w-5 bg-terra-500" /> Daytime high</span>
        <span className="flex items-center gap-1"><span className="h-0.5 w-5 border-t-2 border-dashed border-terra-300" /> Night low</span>
        {beachy && <span className="flex items-center gap-1"><span className="h-0.5 w-5 bg-sage-600" /> Sea</span>}
        <span className="flex items-center gap-1"><span className="h-3 w-2 rounded-sm bg-sage-300" /> Rain</span>
        <span className="flex items-center gap-1"><span className="h-3 w-4 rounded bg-sage-100" /> Ideal month</span>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="tabular w-full min-w-[560px] text-center text-xs">
          <thead><tr className="text-muted"><th className="text-left font-normal">°C / mm</th>{MONTHS.map((m) => <th key={m} className="font-normal">{m}</th>)}</tr></thead>
          <tbody>
            <tr><td className="text-left text-muted">High</td>{data.months.map((m) => <td key={m.month}>{m.high != null ? Math.round(m.high) : "–"}</td>)}</tr>
            <tr><td className="text-left text-muted">Low</td>{data.months.map((m) => <td key={m.month}>{m.low != null ? Math.round(m.low) : "–"}</td>)}</tr>
            {beachy && <tr><td className="text-left text-muted">Sea</td>{data.months.map((m) => <td key={m.month}>{m.sea != null ? Math.round(m.sea) : "–"}</td>)}</tr>}
            <tr><td className="text-left text-muted">Rain days</td>{data.months.map((m) => <td key={m.month}>{m.rainDays}</td>)}</tr>
            <tr><td className="text-left text-muted">Sun h/day</td>{data.months.map((m) => <td key={m.month}>{m.sunHours ?? "–"}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <SourceNote>Real daily observations averaged over {data.period}, from Open-Meteo. Ratings are our honeymoon take on heat, rain, sea and crowds.</SourceNote>
    </div>
  );
}

function When({ d }: { d: Destination }) {
  const { tripFor } = useStore();
  const trip = tripFor("destinations");
  const m = trip.on ? tripMonth(trip) : null;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-12">
        {MONTHS.map((mo, i) => {
          const r = monthRating(d, i + 1);
          return (
            <div key={mo} className={`rounded-xl px-2 py-3 text-center text-sm ${r === "great" ? "bg-sage-600 text-white" : r === "fine" ? "bg-sage-100 text-sage-800" : "bg-white text-muted"} ${m === i + 1 ? "ring-2 ring-terra-400" : ""}`}>
              <div className="font-medium">{mo}</div>
              <div className="text-xs opacity-80">{r === "great" ? "Ideal" : r === "fine" ? "Fine" : "Avoid"}</div>
            </div>
          );
        })}
      </div>
      {m && <p>Your trip month is <span className="mark">{MONTHS_LONG[m - 1]}</span>: {monthRating(d, m) === "great" ? "one of the best times to go." : monthRating(d, m) === "fine" ? "a decent time, with some trade-offs." : "not the best time; see the warnings and the alternatives in Like this, but."}</p>}
      <ClimateChart d={d} highlight={m} />
      {d.events.length > 0 && (
        <div className="card p-5">
          <p className="label mb-2">Events and festivals</p>
          <ul className="space-y-1">{d.events.map((e) => <li key={e.name}><span className="badge mr-2 bg-terra-100 text-terra-700">{MONTHS[e.month - 1]}</span>{e.name}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

function Budget({ d }: { d: Destination }) {
  const { tripFor } = useStore();
  const trip = tripFor("destinations");
  const [nights, setNights] = useState((trip.on && trip.nights) || d.idealNights[1]);
  const [level, setLevel] = useState<Level>(trip.on ? trip.level : "mid");
  const { data: fx } = useFetch<{ date: string; rates: Record<string, number> }>("/api/rates");
  const total = estimateTotal(d, nights, level);
  const flights = 2 * flightPerPerson(d, level);
  const daily = d.dailyCost[level];
  const parts = [
    { k: "Flights (2 people)", v: flights },
    { k: "Stay", v: Math.round(nights * daily * 0.5) },
    { k: "Food and drink", v: Math.round(nights * daily * 0.25) },
    { k: "Activities", v: Math.round(nights * daily * 0.15) },
    { k: "Getting around", v: Math.round(nights * daily * 0.1) },
  ];
  const rate = fx?.rates[d.currency];
  const fits = trip.on && trip.budget != null ? trip.budget - total : null;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="card space-y-6 p-6">
        <div>
          <p className="label mb-2">Nights: <span className="tabular">{nights}</span></p>
          <input type="range" min={3} max={28} value={nights} onChange={(e) => setNights(Number(e.target.value))} className="w-full" aria-label="Nights" />
        </div>
        <Segmented label="Comfort" value={level} onChange={setLevel}
          options={[{ value: "budget", label: "Savvy" }, { value: "mid", label: "Comfy" }, { value: "luxury", label: "Treat ourselves" }]} />
        <div>
          <p className="label">Estimated total for two</p>
          <p className="text-5xl font-medium"><PopNumber value={total} format={eur} /></p>
          {fits != null && (
            <p className={`mt-1 ${fits >= 0 ? "text-sage-700" : "text-terra-700"}`}>
              {fits >= 0 ? `Fits your budget with ${eur(fits)} to spare.` : `Over your budget by ${eur(-fits)}. Try fewer nights or a savvier level.`}
            </p>
          )}
        </div>
        <ul className="space-y-2">
          {parts.map((p) => (
            <li key={p.k} className="flex items-center gap-3">
              <span className="w-40 text-sm text-muted">{p.k}</span>
              <span className="h-2.5 flex-1 rounded-full bg-sage-100"><span className="block h-2.5 rounded-full bg-sage-500 transition-all" style={{ width: `${(p.v / total) * 100}%` }} /></span>
              <span className="tabular w-24 text-right text-sm">{eur(p.v)}</span>
            </li>
          ))}
        </ul>
        <SourceNote>Estimates for two from typical prices; flights are an economy return from Paris. Add 5 to 10% buffer and travel insurance.</SourceNote>
      </div>
      <aside className="space-y-4">
        <div className="card p-5">
          <p className="label mb-2">Money</p>
          {d.currency === "EUR" ? <p>They use the euro. Easy.</p> : rate ? (
            <>
              <p className="text-2xl tabular">€100 = {Math.round(100 * rate).toLocaleString("en-GB")} {d.currency}</p>
              <p className="mt-1 text-sm text-muted">A {eur(daily)} day is about {Math.round(daily * rate).toLocaleString("en-GB")} {d.currency}.</p>
              <SourceNote>Live rate, {fx?.date}</SourceNote>
            </>
          ) : <div className="skeleton h-10 rounded-xl" />}
        </div>
        <div className="card p-5 text-sm">
          <p className="label mb-2">Splurge or save?</p>
          <p>One night at the luxury level costs about the same as <strong className="tabular">{Math.max(1, Math.round(d.dailyCost.luxury / d.dailyCost.mid))}</strong> comfy nights here.</p>
          <p className="mt-2 text-muted">Honeymoon perk: always mention it when booking. Upgrades, champagne and late check-outs happen.</p>
        </div>
      </aside>
    </div>
  );
}

function Getting({ d }: { d: Destination }) {
  const { tripFor } = useStore();
  const trip = tripFor("destinations");
  const dep = trip.on && trip.startDate ? trip.startDate : "2027-07-19";
  const nights = (trip.on && trip.nights) || d.idealNights[1];
  const ret = new Date(new Date(dep).getTime() + nights * 86400000).toISOString().slice(0, 10);
  const place = d.guidePages[0];
  const gf = `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights from Paris to ${place} on ${dep} through ${ret}`)}`;
  const booking = `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(place)}&checkin=${dep}&checkout=${ret}&group_adults=2&no_rooms=1`;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="card space-y-3 p-6">
        <h2 className="script text-3xl text-terra-500">Flights</h2>
        <Row k="Typical time from Paris" v={`${hoursLabel(d.flightHours)} ${d.direct ? "(direct options)" : "(one stop)"}`} />
        <Row k="Typical return fare" v={`${eur(d.flightCost[0])} to ${eur(d.flightCost[1])} per person`} />
        <Row k="Jet lag" v={timeDiffLabel(d.timeDiff)} />
        <p className="text-sm text-muted">
          {Math.abs(d.timeDiff) >= 6 ? "Big jump: plan an easy first day or two." : Math.abs(d.timeDiff) >= 3 ? "Some jet lag: a lazy first day helps." : "Barely any jet lag. Straight to the cocktails."}
        </p>
        <a className="btn btn-primary" href={gf} target="_blank" rel="noreferrer">Live fares on Google Flights</a>
        <p className="text-xs text-muted">Opens with Paris, {d.name.split(" ")[0]} and your dates ({dep} to {ret}) filled in.</p>
      </div>
      <div className="card space-y-3 p-6">
        <h2 className="script text-3xl text-terra-500">Stays</h2>
        <p className="text-sm">Best styles here: {d.stayTypes.join(", ")}.</p>
        <a className="btn btn-ghost" href={booking} target="_blank" rel="noreferrer">Live prices on Booking.com</a>
        <div className="rounded-xl bg-terra-50 p-4 text-sm text-terra-700">
          <strong>Name check:</strong> book flights in the name on the passport you will travel with. If a name changes after the wedding, the ticket and passport must still match.
        </div>
      </div>
    </div>
  );
}

function Practical({ d }: { d: Destination }) {
  const { state } = useStore();
  const passports = Array.from(new Set([...state.profiles.sarah.passports, ...state.profiles.cedric.passports]));
  const { data: visa, loading } = useFetch<VisaData>(passports.length ? `/api/visa?passports=${passports.join(",")}&dest=${d.countryCode}` : null);
  const page = COUNTRY_GUIDE[d.country] ?? d.country;
  const { data: guide, loading: gl } = useFetch<{ url: string; sections: Record<string, string> }>(`/api/guide?practical=1&pages=${encodeURIComponent(page)}`);
  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h2 className="script mb-3 text-3xl text-terra-500">Entry for each of you</h2>
        {!passports.length ? (
          <p>Add passports on <Link className="underline" href="/profile">your profiles</Link> and this turns into a personal visa check.</p>
        ) : loading ? <div className="skeleton h-16 rounded-xl" /> : (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["sarah", "cedric"] as Who[]).map((w) => (
              <div key={w} className="rounded-2xl border border-sage-100 bg-white p-4">
                <div className="mb-2 flex items-center gap-2"><Avatar who={w} small /> <strong>{state.profiles[w].name}</strong></div>
                {state.profiles[w].passports.length ? state.profiles[w].passports.map((p) => (
                  <VisaCell key={p} passport={p} dest={d} data={visa} titre={state.profiles[w].titre} />
                )) : <p className="text-sm text-muted">No passport added yet.</p>}
              </div>
            ))}
          </div>
        )}
        <SourceNote>From the open Passport Index dataset, refreshed daily here. Rules change: confirm on the official government site before booking.</SourceNote>
      </div>
      <div className="card p-6">
        <h2 className="script mb-3 text-3xl text-terra-500">Practical guide to {d.country}</h2>
        {gl && <div className="skeleton h-40 rounded-xl" />}
        {guide && Object.entries(guide.sections).filter(([, v]) => v).map(([k, v]) => (
          <details key={k} className="group border-b border-sage-100 py-3 last:border-0">
            <summary className="flex cursor-pointer list-none items-center justify-between font-medium">
              {k}<span className="text-sage-500 transition group-open:rotate-45">+</span>
            </summary>
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted">{v.split("\n\n").map((p, i) => <p key={i}>{p}</p>)}</div>
          </details>
        ))}
        {guide && <SourceNote>Live from <a className="underline" href={guide.url} target="_blank" rel="noreferrer">Wikivoyage</a> (CC BY-SA)</SourceNote>}
      </div>
    </div>
  );
}

function Listings({ d, kinds, extra, extraTitle }: { d: Destination; kinds: ListingKind[]; extra: string[]; extraTitle: string }) {
  const { data, loading, error } = useFetch<{ pages: { title: string; url: string }[]; listings: Listing[] }>(`/api/guide?pages=${encodeURIComponent(d.guidePages.join(","))}`);
  const [q, setQ] = useState("");
  const items = useMemo(
    () => (data?.listings ?? []).filter((l) => kinds.includes(l.kind)).filter((l) => !q || `${l.name} ${l.description}`.toLowerCase().includes(q.toLowerCase())),
    [data, kinds, q],
  );
  const LABEL: Record<ListingKind, string> = { see: "See", do: "Do", eat: "Eat", drink: "Drink", buy: "Shop", sleep: "Stay" };
  return (
    <div className="space-y-5">
      <div className="card p-5">
        <p className="label mb-2">{extraTitle}</p>
        <div className="flex flex-wrap gap-2">{extra.map((x) => <span key={x} className="badge bg-sage-100 px-3 py-1 text-sm text-sage-800">{x}</span>)}</div>
      </div>
      <input className="field" placeholder="Filter these places..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter places" />
      {loading && <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-36 rounded-3xl" />)}</div>}
      {error && <p className="text-muted">The guide is taking a nap. Try again in a moment.</p>}
      {data && items.length === 0 && <Empty title="Nothing listed yet" body="The live guide has no entries of this kind for this place. Try the Nearby map spots tab." />}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((l) => {
          const key = `spot:${d.id}:${l.kind}:${l.name}`;
          return (
            <div key={key} className="card flex flex-col gap-2 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="badge bg-sage-100 text-sage-800">{LABEL[l.kind]}</span>
                  <h3 className="mt-1 text-lg font-medium leading-snug">{l.name}</h3>
                  {l.alt && <p className="text-sm text-muted">{l.alt}</p>}
                </div>
                <Heart size="sm" id={key} item={{ label: l.name, kind: l.kind, href: `/destinations/${d.id}`, note: d.name }} />
              </div>
              {l.description && <p className="text-sm leading-relaxed text-muted">{l.description}</p>}
              <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm">
                {l.price && <span><span className="text-muted">Price:</span> {l.price}</span>}
                {l.hours && <span><span className="text-muted">Hours:</span> {l.hours}</span>}
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {l.lat != null && l.lon != null && <a className="text-sage-700 underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=17/${l.lat}/${l.lon}`}>Map</a>}
                {l.url && <a className="text-sage-700 underline" target="_blank" rel="noreferrer" href={l.url}>Website</a>}
                <span className="text-muted">{l.page}</span>
              </div>
            </div>
          );
        })}
      </div>
      {data && <SourceNote>Live from Wikivoyage: {data.pages.map((p, i) => <span key={p.url}>{i > 0 && ", "}<a className="underline" href={p.url} target="_blank" rel="noreferrer">{p.title}</a></span>)} (CC BY-SA)</SourceNote>}
    </div>
  );
}

const NEARBY = [
  { k: "cafe", l: "Cafes" }, { k: "restaurant", l: "Restaurants" }, { k: "bar", l: "Bars" }, { k: "bakery", l: "Bakeries" },
  { k: "icecream", l: "Ice cream" }, { k: "viewpoint", l: "Viewpoints" }, { k: "beach", l: "Beaches" }, { k: "market", l: "Markets" },
  { k: "spa", l: "Spas" }, { k: "shop", l: "Boutiques" },
];

function Nearby({ d }: { d: Destination }) {
  const [kind, setKind] = useState("cafe");
  const { data, loading, error } = useFetch<{ places: { id: string; name: string; lat: number; lon: number; cuisine?: string; website?: string; hours?: string; outdoor?: boolean }[] }>(
    `/api/places?lat=${d.lat}&lon=${d.lon}&kind=${kind}&radius=4000`,
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">{NEARBY.map((n) => <button key={n.k} className="chip" aria-pressed={kind === n.k} onClick={() => setKind(n.k)}>{n.l}</button>)}</div>
      <p className="text-sm text-muted">Within 4 km of the centre of {d.name}, straight from the map.</p>
      {loading && <div className="skeleton h-48 rounded-3xl" />}
      {error && <p className="text-muted">{error.includes("busy") ? "The map server is busy. Try again in a minute." : "Could not load map spots right now."}</p>}
      {data && data.places.length === 0 && <Empty title="Nothing on the map" body="No places of this kind are mapped nearby. Try another kind." />}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data?.places.slice(0, 45).map((p) => {
          const key = `map:${d.id}:${p.id}`;
          return (
            <li key={p.id} className="card flex items-start justify-between gap-2 p-4">
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-muted">{[p.cuisine, p.outdoor && "outdoor seating"].filter(Boolean).join(" · ")}</p>
                <div className="mt-1 flex gap-3 text-sm">
                  <a className="text-sage-700 underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`}>Map</a>
                  {p.website && <a className="text-sage-700 underline" target="_blank" rel="noreferrer" href={p.website}>Website</a>}
                </div>
              </div>
              <Heart size="sm" id={key} item={{ label: p.name, kind, href: `/destinations/${d.id}`, note: d.name }} />
            </li>
          );
        })}
      </ul>
      <SourceNote>© OpenStreetMap contributors (ODbL), live.</SourceNote>
    </div>
  );
}

function Similar({ d }: { d: Destination }) {
  const [mode, setMode] = useState<LikeBut>("any");
  const list = similar(d, mode, 6);
  return (
    <div className="space-y-4">
      <Segmented label="Like this, but" value={mode} onChange={setMode}
        options={[{ value: "any", label: "Just similar" }, { value: "cheaper", label: "Cheaper" }, { value: "closer", label: "Closer" }, { value: "quieter", label: "Quieter" }]} />
      {list.length === 0 ? <Empty title="This one is unique" body="Nothing in the hub fits that twist. Try another." /> : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map(({ o, sim }) => <DestinationCard key={o.id} d={o} score={Math.round(sim * 100)} compact />)}
        </div>
      )}
      <p className="text-sm text-muted">Match is how alike the vibe is. <Tip tip="We compare the vibe scores (beach, culture, food, romance and so on) of every place.">How?</Tip></p>
    </div>
  );
}
