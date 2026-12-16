"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { MONTHS, MONTHS_LONG, fmtMoney, useT } from "@/lib/i18n";
import { dname, estimateTotal, hoursLabel, monthRating, tagline } from "@/lib/logic";
import { monthClimate, bookingLinks } from "@/lib/live";
import { useFetch } from "@/lib/useFetch";
import { stopViews } from "@/lib/warm";
import { flag } from "@/lib/countries";
import { uid, type ItemKind } from "@/lib/model";
import type { Listing } from "@/lib/wikivoyage";
import { experienceLinks } from "@/lib/links";
import { useForYou } from "@/lib/suggest";
import { Icon, type IconName } from "@/components/Icon";
import { Empty, Photo, Skeleton, Tip, cx } from "@/components/ui";
import { VISA_SHORT, useCoupleVisa, type VisaLevel } from "@/components/Visa";
import { InspirationSection } from "@/app/discover/Inspiration";
import { MapView, type MapPoint } from "@/components/MapView";
import type { Video } from "@/app/api/videos/route";

/** Thumbnail of a Commons file at a standard width (other widths are refused). */
export function commonsThumb(file: string, w: 330 | 500 | 960 = 500) {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${w}`;
}

export const guideUrl = (d: Destination) => `/api/guide?pages=${encodeURIComponent(d.guidePages.join(","))}`;

/** The couple's own trip dates: first day and the day they fly home. */
/** The destination the page is showing; a built trip brings its own number of nights. */
export const PageDest = createContext<Destination | null>(null);
/** Inside one city's tab of a multi-city trip: that city's nights, counted from the trip start. */
export const StopLeg = createContext<{ offset: number; nights: number } | null>(null);

export function useTripDates() {
  const { s } = useStore();
  const pd = useContext(PageDest);
  const leg = useContext(StopLeg);
  const nightsN = leg?.nights || pd?.trip?.nights || s.trip.nights;
  const tripStart = s.trip.start || null;
  const start = tripStart && leg?.offset ? new Date(new Date(tripStart + "T12:00").getTime() + leg.offset * 86400000).toISOString().slice(0, 10) : tripStart;
  const end = start ? new Date(new Date(start + "T12:00").getTime() + nightsN * 86400000).toISOString().slice(0, 10) : null;
  const month = start ? Number(start.slice(5, 7)) : 7;
  return { start, end, month, nights: nightsN };
}

const VISA_TONE: Record<VisaLevel, string> = { easy: "bg-sage-100 text-sage-800", online: "bg-ochre-50 text-[#5d4310]", arrival: "bg-ochre-50 text-[#5d4310]", hard: "bg-clay-100 text-clay-800", unknown: "bg-linen text-ink-2" };

/* ================================================================== decision bar */

/** Everything that decides "is this for us?", as eight big tiles in two rows, each jumping to its section. */
export function DecisionBar({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { month, nights } = useTripDates();
  const mc = monthClimate(d, month);
  const r = monthRating(d, month);
  const total = Math.round(estimateTotal(d, nights, s.trip.level) / 50) * 50;
  const ok = total <= s.trip.budget;
  const visa = useCoupleVisa([d]).get(d);
  // a trip across several countries: papers for each country, not just the first one
  const countries = useMemo(() => {
    const seen = new Set<string>();
    return stopViews(d).filter((v) => v.countryCode && !seen.has(v.countryCode) && (seen.add(v.countryCode), true));
  }, [d]);
  const multi = useCoupleVisa(countries);
  const pick = useForYou().picks.find((p) => p.d.id === d.id);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const paris = new Date(now).toLocaleTimeString("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
  const [ph, pm] = paris.split(":").map(Number);
  const lh = (((ph + d.timeDiff) % 24) + 24) % 24;
  const there = `${String(Math.floor(lh)).padStart(2, "0")}:${String((pm + Math.round((d.timeDiff % 1) * 60) + 60) % 60).padStart(2, "0")}`;
  const tile = "group relative flex min-h-[156px] flex-col justify-between gap-2 overflow-hidden rounded-[20px] p-4 md:min-h-[172px] md:p-5 transition-transform duration-300 hover:-translate-y-0.5";
  const kick = "text-[13px] font-semibold tracking-[0.08em] uppercase opacity-70";
  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      <a href="#story" className={cx(tile, "bg-ink text-ivory")}>
        <span className={kick}>{tr("Fit for you two", "Pour vous deux")}</span>
        <span className="display num text-[40px] leading-none md:text-[60px]">{pick ? `${pick.score}%` : "—"}</span>
        <span className="text-[14px] text-ivory/70">{tr("season, budget, flight and papers", "saison, budget, vol et papiers")}</span>
      </a>
      <a href="#weather" className={cx(tile, r === "great" ? "bg-grain-sage text-white" : r === "fine" ? "bg-ochre-50 text-[#5d4310]" : "bg-clay-100 text-clay-800")}>
        <span className={kick}>{MONTHS_LONG[lang][month - 1]}</span>
        <span className="display text-[28px] leading-none md:text-[40px]">{r === "great" ? tr("Ideal", "Idéal") : r === "fine" ? tr("Good", "Bien") : tr("Off season", "Hors saison")}</span>
        <span className="num text-[14.5px] opacity-85">{mc ? `${Math.round(mc.hi)}° · ${Math.round(mc.rain)} mm ${tr("of rain", "de pluie")}` : ""}</span>
      </a>
      <a href="#getting-there" className={cx(tile, "border border-line bg-white")}>
        <span className={cx(kick, "flex items-center gap-1.5 text-ink-3")}><Icon name="plane" size={15} />{tr("From Paris", "Depuis Paris")}</span>
        <span className="display num text-[32px] leading-none md:text-[46px]">{hoursLabel(d.flightHours)}</span>
        <span className="text-[14.5px] text-ink-3">{d.direct ? tr("direct flights exist", "vols directs possibles") : tr("usually one change", "souvent une escale")}</span>
      </a>
      <a href="#budget" className={cx(tile, ok ? "bg-linen" : "bg-clay-100")}>
        <span className={cx(kick, "flex items-center gap-1.5 text-ink-3")}><Icon name="wallet" size={15} />{tr(`${nights} nights for two`, `${nights} nuits à deux`)}</span>
        <span className="display num text-[28px] leading-none md:text-[44px]">≈ {fmtMoney(total, lang)}</span>
        <span className={cx("text-[14.5px] font-medium", ok ? "text-sage-700" : "text-clay-700")}>{ok ? tr(`${fmtMoney(s.trip.budget - total, lang)} under budget`, `${fmtMoney(s.trip.budget - total, lang)} sous le budget`) : tr(`${fmtMoney(total - s.trip.budget, lang)} over budget`, `${fmtMoney(total - s.trip.budget, lang)} au-dessus`)}</span>
      </a>
      <a href="#weather" className={cx(tile, "border border-line bg-white")}>
        <span className={cx(kick, "text-ink-3")}>{tr("Best months", "Meilleurs mois")}</span>
        <span className="flex h-12 items-end gap-[3px]">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
            const x = monthRating(d, m);
            return <span key={m} title={MONTHS_LONG[lang][m - 1]} className={cx("flex-1 rounded-[3px]", x === "great" ? "h-full bg-sage-600" : x === "fine" ? "h-2/3 bg-sage-200" : "h-1/4 bg-sand", m === month && "ring-2 ring-clay-500 ring-offset-1")} />;
          })}
        </span>
        <span className="flex justify-between text-[12.5px] text-ink-3 capitalize">{[1, 4, 7, 10, 12].map((m) => <span key={m}>{MONTHS[lang][m - 1]}</span>)}</span>
      </a>
      <a href="#getting-there" className={cx(tile, "border border-line bg-white")}>
        <span className={cx(kick, "flex items-center gap-1.5 text-ink-3")}><Icon name="clock" size={15} />{tr("Right now", "En ce moment")}</span>
        <span className="flex items-end gap-3">
          <span><span className="display num block text-[28px] leading-none md:text-[40px]">{there}</span><span className="text-[13.5px] text-ink-3">{tr("there", "là-bas")}</span></span>
          <span className="pb-1"><span className="num block text-[17px] font-semibold text-ink-3">{paris}</span><span className="text-[13.5px] text-ink-3">Paris</span></span>
        </span>
        <span className="text-[14.5px] text-ink-3">{d.timeDiff === 0 ? tr("same time as Paris", "même heure qu'à Paris") : `${d.timeDiff > 0 ? "+" : "−"}${Math.abs(d.timeDiff)} h · ${Math.abs(d.timeDiff) >= 5 ? tr("plan a jet-lag day", "prévoir un jour calme") : tr("no real jet lag", "pas de vrai décalage")}`}</span>
      </a>
      <a href="#entry" className={cx(tile, "border border-line bg-white")}>
        <span className={cx(kick, "flex items-center gap-1.5 text-ink-3")}><Icon name="passport" size={15} />{tr("Papers", "Papiers")}</span>
        <span className="space-y-2">
          {countries.length > 1 ? (
            countries.map((c) => {
              const v = multi.get(c);
              return (
                <span key={c.countryCode} className="block">
                  <span className="block truncate text-[16px] font-semibold">{flag(c.countryCode)} {c.country}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {v ? v.people.map((p) => (
                      <span key={p.traveller.id} className={cx("rounded-full px-2 py-0.5 text-[13px] font-semibold", VISA_TONE[p.result.level])}>
                        {p.traveller.name} · {VISA_SHORT[p.result.level][lang]}
                      </span>
                    )) : <span className="text-[13px] text-ink-3">…</span>}
                  </span>
                </span>
              );
            })
          ) : visa ? visa.people.map((p) => (
            <span key={p.traveller.id} className="flex items-center justify-between gap-2">
              <span className="display truncate text-[22px] leading-none">{p.traveller.name}</span>
              <span className={cx("shrink-0 rounded-full px-2.5 py-1 text-[14px] font-semibold", VISA_TONE[p.result.level])}>{VISA_SHORT[p.result.level][lang]}</span>
            </span>
          )) : <span className="text-[14.5px] text-ink-3">{tr("Add nationalities", "Ajoutez les nationalités")}</span>}
        </span>
        <span className="text-[14px] text-ink-3">{tr("steps and dates below", "étapes et dates plus bas")}</span>
      </a>
      <a href="#romance" className={cx(tile, "bg-grain-clay text-white")}>
        <span className={kick}>{tr("The honeymoon moment", "Le moment lune de miel")}</span>
        <span className="display text-[18px] leading-snug md:text-[21px]">“{d.romance ?? tagline(d, lang)}”</span>
        <span className="text-[14px] opacity-80">{tr("ideas for two →", "idées à deux →")}</span>
      </a>
    </div>
  );
}

/* ================================================================== where to stay */

type Tier = "budget" | "mid" | "splurge";

/** Hotels from the guide, by price band, with booking, reviews and the map one tap away. */
export function WhereToStay({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { start, end } = useTripDates();
  const { data, loading } = useFetch<{ listings: Listing[] }>(guideUrl(d));
  const stays = useMemo(() => (data?.listings ?? []).filter((l) => l.kind === "sleep"), [data]);
  const want: Tier = s.trip.level === "luxury" ? "splurge" : s.trip.level === "budget" ? "budget" : "mid";
  const counts = { budget: 0, mid: 0, splurge: 0, none: 0 } as Record<Tier | "none", number>;
  stays.forEach((l) => counts[l.tier ?? "none"]++);
  const [tier, setTier] = useState<Tier | "all">("all");
  const shown = useMemo(() => {
    const list = tier === "all" ? stays : stays.filter((l) => l.tier === tier);
    // the couple's own style first, photos first
    const rank = (l: Listing) => (l.tier === "splurge" ? 0 : l.tier === want ? 1 : 2) * 2 + (l.image ? 0 : 1);
    return [...list].sort((a, b) => rank(a) - rank(b));
  }, [stays, tier, want]);
  const place = d.guidePages[0] ?? d.name;
  const links = bookingLinks(d, { from: "PAR", start, end });
  const fmtD = (iso: string) => new Date(iso + "T12:00").toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short" });
  const searches = [
    { label: "Booking.com", url: links.booking },
    { label: "Google Hotels", url: links.hotels },
    { label: "Airbnb", url: `https://www.airbnb.com/s/${encodeURIComponent(place)}/homes?adults=2${start && end ? `&checkin=${start}&checkout=${end}` : ""}` },
    { label: "Tripadvisor", url: `https://www.tripadvisor.com/Search?q=${encodeURIComponent(place + " hotels")}` },
    { label: "Mr & Mrs Smith", url: `https://www.mrandmrssmith.com/search?q=${encodeURIComponent(place)}` },
  ];
  const TIER: Record<Tier, string> = { budget: tr("Simple", "Simple"), mid: tr("Comfortable", "Confortable"), splurge: tr("Splurge", "Folie") };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-[16px] bg-linen/70 p-3">
        <span className="flex items-center gap-1.5 px-1 text-[14.5px] font-semibold">
          <Icon name="calendar" size={17} />
          {start && end ? `${fmtD(start)} → ${fmtD(end)}` : tr("Your dates", "Vos dates")} · {tr("2 adults", "2 adultes")}
        </span>
        <span className="flex-1" />
        {searches.map((x) => (
          <a key={x.label} href={x.url} target="_blank" rel="noreferrer" className="chip !h-8 !bg-white !text-[14px]">
            {x.label} <Icon name="external" size={14} className="opacity-50" />
          </a>
        ))}
      </div>

      {d.stayTypes?.length ? (
        <div className="mb-5 flex flex-wrap gap-2">
          {d.stayTypes.map((t) => (
            <a key={t} href={`https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${place} ${t}`)}&group_adults=2${start && end ? `&checkin=${start}&checkout=${end}` : ""}`} target="_blank" rel="noreferrer" className="chip">
              <Icon name="bed" size={17} /> {t}
            </a>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : !stays.length ? (
        <Empty icon="bed" title={tr("No hotels in the guide for this place", "Pas d'hôtels dans le guide pour ce lieu")} body={tr("Use the searches above: they open with your dates.", "Utilisez les recherches ci-dessus : elles s'ouvrent à vos dates.")} />
      ) : (
        <>
          <div className="scroll-x mb-4 flex gap-2">
            <button className="chip" aria-pressed={tier === "all"} onClick={() => setTier("all")}>
              {tr("All", "Tous")} <span className="num opacity-60">{stays.length}</span>
            </button>
            {(["splurge", "mid", "budget"] as const).filter((t) => counts[t]).map((t) => (
              <button key={t} className="chip" aria-pressed={tier === t} onClick={() => setTier(t)}>
                {"€".repeat(t === "budget" ? 1 : t === "mid" ? 2 : 3)} {TIER[t]} <span className="num opacity-60">{counts[t]}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.slice(0, 12).map((l, i) => (
              <PlaceTile key={l.name + i} l={l} d={d} badge={l.tier ? `${"€".repeat(l.tier === "budget" ? 1 : l.tier === "mid" ? 2 : 3)} ${TIER[l.tier]}` : undefined} book={{ label: "Booking", url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${l.name} ${place}`)}&group_adults=2${start && end ? `&checkin=${start}&checkout=${end}` : ""}` }} />
            ))}
          </div>
          {shown.length > 12 && <p className="mt-3 text-[14px] text-ink-3">{tr(`${shown.length - 12} more on the map below`, `${shown.length - 12} de plus sur la carte plus bas`)}</p>}
        </>
      )}
    </div>
  );
}

const KIND_TO_ITEM: Record<Listing["kind"], ItemKind> = { see: "activity", do: "activity", eat: "food", drink: "food", buy: "other", sleep: "stay" };

/** One place from the guide as a photo card: price, two lines, then reviews, map, booking and "save". */
export function PlaceTile({ l, d, badge, book }: { l: Listing; d: Destination; badge?: string; book?: { label: string; url: string } }) {
  const { tr } = useT();
  const { s, update, me, toast } = useStore();
  const L = experienceLinks(l.name, d);
  const saved = s.items.some((i) => i.destId === d.id && i.title === l.name);
  // no photo in the guide: borrow the one the place shows on its own website
  const own = useFetch<{ image: string | null; site?: string }>(!l.image && l.url ? `/api/placephoto?pages=${encodeURIComponent(d.guidePages.join(","))}&name=${encodeURIComponent(l.name)}` : null);
  const photo = l.image ? commonsThumb(l.image) : own.data?.image ?? null;
  const save = () => {
    if (!me || saved) return;
    update(
      (p) => ({ ...p, items: [...p.items, { id: uid(), kind: KIND_TO_ITEM[l.kind], title: l.name, status: "idea", destId: d.id, link: l.url, address: l.address, lat: l.lat, lon: l.lon, notes: l.description, likes: [me.id], createdBy: me.id, updatedAt: new Date().toISOString() }] }),
      { en: `saved ${l.name}`, fr: `a gardé ${l.name}` },
    );
    toast({ text: tr(`${l.name} saved to your trip`, `${l.name} gardé pour le voyage`), tone: "success" });
  };
  return (
    <article className="flex w-full flex-col overflow-hidden rounded-[16px] border border-line bg-white">
      {photo || own.loading ? (
        <div className="relative">
          <Photo src={photo} alt={l.name} className="h-44 w-full" />
          {badge && <span className="absolute top-2.5 left-2.5 rounded-full bg-white/90 px-2 py-0.5 text-[13px] font-semibold backdrop-blur">{badge}</span>}
          {own.data?.site && <span className="absolute right-2 bottom-2 rounded bg-black/55 px-1.5 py-0.5 text-[12px] text-white">{own.data.site}</span>}
        </div>
      ) : badge ? (
        <span className="mx-4 mt-4 self-start rounded-full bg-linen px-2 py-0.5 text-[13px] font-semibold">{badge}</span>
      ) : null}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[16.5px] leading-snug font-semibold">{l.name}</h3>
          {me && (
            <Tip text={saved ? tr("Saved", "Gardé") : tr("Save to our trip", "Garder pour le voyage")}>
              <button onClick={save} className={cx("grid size-7 shrink-0 place-items-center rounded-full", saved ? "bg-sage-600 text-white" : "bg-linen text-ink-2 hover:bg-sand")} aria-label={tr("Save", "Garder")}>
                <Icon name={saved ? "check" : "plus"} size={16} />
              </button>
            </Tip>
          )}
        </div>
        <p className="mt-0.5 flex flex-wrap gap-x-2 text-[14px] text-ink-3">
          {l.price && <span className="num line-clamp-1 font-medium text-sage-700">{l.price}</span>}
          {d.guidePages.length > 1 && <span className="flex items-center gap-0.5"><Icon name="pin" size={14} />{l.page}</span>}
        </p>
        {l.description && <p className="mt-1.5 line-clamp-2 text-[14.5px] text-ink-2">{l.description}</p>}
        <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
          {book && <a href={book.url} target="_blank" rel="noreferrer" className="rounded-full bg-ink px-2.5 py-1 text-[13.5px] font-semibold text-ivory">{book.label}</a>}
          <a href={L.tripadvisor} target="_blank" rel="noreferrer" className="rounded-full bg-linen px-2.5 py-1 text-[13.5px] font-semibold text-ink-2 hover:bg-sand">{tr("Reviews", "Avis")}</a>
          <a href={l.lat != null ? `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lon}` : L.maps} target="_blank" rel="noreferrer" className="rounded-full bg-linen px-2.5 py-1 text-[13.5px] font-semibold text-ink-2 hover:bg-sand">Maps</a>
          {l.url && <a href={l.url} target="_blank" rel="noreferrer" className="rounded-full bg-linen px-2.5 py-1 text-[13.5px] font-semibold text-ink-2 hover:bg-sand">{tr("Website", "Site")}</a>}
        </div>
      </div>
    </article>
  );
}

export function distKm(a: number, b: number, c: number, e: number) {
  const R = 6371, r = Math.PI / 180;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((e - b) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/* ================================================================== getting there */

export function GettingThere({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { start, end } = useTripDates();
  const from = s.travellers[0]?.airport || "CDG";
  const links = bookingLinks(d, { from: "Paris", start, end });
  const page = d.country.includes("(") ? d.guidePages[0] : d.country === "Türkiye" ? "Turkey" : d.country;
  const local = useFetch<{ sections: Record<string, string>; url: string }>(`/api/guide?pages=${encodeURIComponent(d.guidePages[0] ?? page)}&practical=1`);
  const fmtD = (iso: string) => new Date(iso + "T12:00").toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short" });
  const city = d.guidePages[0] ?? d.name;
  const kayak = `https://www.kayak.fr/flights/PAR-${encodeURIComponent(city)}${start && end ? `/${start}/${end}` : ""}/2adults`;
  const snip = (t?: string) => (t ? t.split(/(?<=\.)\s+/).slice(0, 3).join(" ") : "");
  const getIn = snip(local.data?.sections["Get in"]);
  const around = snip(local.data?.sections["Get around"]);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="contents">
        {[
          { icon: "plane" as const, t: tr("Arriving", "Arriver"), text: getIn },
          { icon: "car" as const, t: tr("Getting around", "Se déplacer"), text: around },
        ].map((x) => (
          <div key={x.t} className="rounded-[18px] border border-line bg-white p-5">
            <p className="flex items-center gap-2 text-[15.5px] font-semibold"><Icon name={x.icon} size={16} className="text-sage-600" />{x.t}</p>
            {local.loading ? <Skeleton className="mt-3 h-16" /> : <p className="mt-2 line-clamp-4 text-[15px] text-ink-2">{x.text || tr("See the practical guide below.", "Voir le guide pratique plus bas.")}</p>}
          </div>
        ))}
        {local.data?.url && <a href="#practical" className="text-[14px] font-semibold text-clay-600 hover:underline">{tr("Full practical guide ↓", "Tout le guide pratique ↓")}</a>}
      </div>
    </div>
  );
}

/* ================================================================== videos */

/** Real videos about the place, played right here, plus the couple's own saved clips. */
export function Videos({ d }: { d: Destination }) {
  const { tr } = useT();
  const place = d.name.split(/ & | and /)[0];
  const tabs = [
    { k: "guide", label: tr("Travel guide", "Guide de voyage"), q: `${place} travel guide` },
    { k: "honeymoon", label: tr("Honeymoon", "Lune de miel"), q: `${place} honeymoon` },
    { k: "hotels", label: tr("Hotels", "Hôtels"), q: `best hotels ${place}` },
    { k: "drone", label: tr("From above", "Vu du ciel"), q: `${place} 4k drone` },
    { k: "fr", label: tr("In French", "En français"), q: `${place} voyage vlog` },
  ];
  const [k, setK] = useState(tabs[0].k);
  const tab = tabs.find((t) => t.k === k)!;
  const { data, loading, error } = useFetch<{ videos: Video[] }>(`/api/videos?q=${encodeURIComponent(tab.q)}`);
  const [playing, setPlaying] = useState<string | null>(null);
  const vids = data?.videos ?? [];
  const main = vids.find((v) => v.id === playing) ?? vids[0];
  return (
    <div>
      <div className="scroll-x mb-4 flex gap-2">
        {tabs.map((t) => (
          <button key={t.k} className="chip" aria-pressed={k === t.k} onClick={() => { setK(t.k); setPlaying(null); }}>
            {t.label}
          </button>
        ))}
      </div>
      {loading ? (
        <Skeleton className="aspect-video w-full" />
      ) : error || !main ? (
        <Empty icon="camera" title={tr("Videos didn't load", "Les vidéos n'ont pas chargé")} body={<a className="underline" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(tab.q)}`} target="_blank" rel="noreferrer">{tr("Open on YouTube", "Ouvrir sur YouTube")}</a>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <div className="relative aspect-video overflow-hidden rounded-[16px] bg-ink">
              {playing ? (
                <iframe
                  key={main.id}
                  src={`https://www.youtube-nocookie.com/embed/${main.id}?autoplay=1&rel=0&modestbranding=1`}
                  title={main.title}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <button onClick={() => setPlaying(main.id)} className="group absolute inset-0" aria-label={tr("Play", "Lire")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://i.ytimg.com/vi/${main.id}/hqdefault.jpg`} alt="" className="h-full w-full object-cover opacity-90" />
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid size-16 place-items-center rounded-full bg-white/95 text-ink shadow-lg transition-transform group-hover:scale-110"><Icon name="play" size={26} /></span>
                  </span>
                </button>
              )}
            </div>
            <p className="mt-2 text-[16px] font-semibold">{main.title}</p>
            <p className="text-[14px] text-ink-3">{[main.channel, main.views, main.ago].filter(Boolean).join(" · ")}</p>
          </div>
          <ul className="grid max-h-[460px] grid-cols-2 gap-2 overflow-y-auto pr-1 lg:grid-cols-1">
            {vids.filter((v) => v.id !== main.id).slice(0, 8).map((v) => (
              <li key={v.id}>
                <button onClick={() => setPlaying(v.id)} className="flex w-full gap-2.5 rounded-[12px] p-1 text-left hover:bg-linen">
                  <span className="relative w-[120px] shrink-0 overflow-hidden rounded-[8px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                    {v.length && <span className="num absolute right-1 bottom-1 rounded bg-black/75 px-1 text-[12.5px] text-white">{v.length}</span>}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-[14px] leading-snug font-semibold">{v.title}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-ink-3">{v.channel}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-8">
        <p className="mb-2 text-[16px] font-semibold">{tr("Your saved clips", "Vos clips gardés")}</p>
        <p className="mb-3 text-[14px] text-ink-3">{tr("Paste a TikTok, Reel or any link: it plays here for both of you.", "Collez un TikTok, un Reel ou un lien : il se lit ici pour vous deux.")}</p>
        <InspirationSection destId={d.id} />
      </div>
      <p className="mt-4 text-[13px] text-ink-3">
        YouTube · <Link href="/sources" className="underline">{tr("sources", "sources")}</Link>
      </p>
    </div>
  );
}

/* ================================================================== map */

const MAP_KINDS: { k: Listing["kind"] | "mine"; icon: IconName; en: string; fr: string }[] = [
  { k: "see", icon: "camera", en: "See", fr: "Voir" },
  { k: "do", icon: "ticket", en: "Do", fr: "Faire" },
  { k: "eat", icon: "fork", en: "Eat", fr: "Manger" },
  { k: "drink", icon: "sparkle", en: "Drink", fr: "Boire" },
  { k: "sleep", icon: "bed", en: "Sleep", fr: "Dormir" },
  { k: "buy", icon: "gift", en: "Shop", fr: "Shopping" },
  { k: "mine", icon: "heart", en: "Saved", fr: "Gardés" },
];

/** Map first, the places underneath as photo cards; pins and cards follow each other. */
export function MapSection({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { data, loading } = useFetch<{ listings: Listing[]; pages: { title: string; url: string }[] }>(guideUrl(d));
  const [kind, setKind] = useState<(typeof MAP_KINDS)[number]["k"]>("see");
  const [sel, setSel] = useState<string | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const all = data?.listings ?? [];
  const mine = new Set(s.items.filter((i) => i.destId === d.id).map((i) => i.title));
  const list = (kind === "mine" ? all.filter((l) => mine.has(l.name)) : all.filter((l) => l.kind === kind)).sort((a, b) => (a.image ? 0 : 1) - (b.image ? 0 : 1));
  const key = (l: Listing, i: number) => `${l.name}#${i}`;
  const points: MapPoint[] = list.flatMap((l, i) => (l.lat != null && l.lon != null ? [{ id: key(l, i), lat: l.lat, lon: l.lon, label: l.name, tone: mine.has(l.name) ? ("sage" as const) : ("clay" as const), number: i + 1 }] : []));
  const pick = (id: string) => {
    setSel(id);
    rail.current?.querySelector(`[data-k="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  };
  const count = (k: (typeof MAP_KINDS)[number]["k"]) => (k === "mine" ? all.filter((l) => mine.has(l.name)).length : all.filter((l) => l.kind === k).length);
  return (
    <div>
      <div className="relative overflow-hidden rounded-[20px] border border-line">
        {loading ? <Skeleton className="h-[460px] w-full" /> : <MapView points={points} selected={sel} onSelect={pick} className="h-[420px] w-full md:h-[480px]" />}
        <div className="scroll-x pointer-events-none absolute inset-x-0 top-0 flex gap-1.5 p-3">
          {MAP_KINDS.map((m) => {
            const n = count(m.k);
            return (
              <button key={m.k} disabled={!n} onClick={() => { setKind(m.k); setSel(null); }} className={cx("pointer-events-auto flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14.5px] font-semibold shadow-[var(--shadow-1)] transition-colors disabled:opacity-40", kind === m.k ? "bg-ink text-ivory" : "bg-white/95 text-ink backdrop-blur")}>
                <Icon name={m.icon} size={16} />{lang === "fr" ? m.fr : m.en}<span className="num opacity-60">{n}</span>
              </button>
            );
          })}
        </div>
      </div>
      {!loading && !list.length ? (
        <p className="mt-4 text-[15px] text-ink-3">{kind === "mine" ? tr("Tap + on any place to keep it here.", "Touchez + sur un lieu pour le garder ici.") : tr("Nothing in this category.", "Rien dans cette catégorie.")}</p>
      ) : (
        <div ref={rail} className="scroll-x -mx-4 mt-4 flex snap-x gap-3 px-4 pb-2 md:mx-0 md:px-0">
          {list.map((l, i) => (
            <div key={key(l, i)} data-k={key(l, i)} onMouseEnter={() => setSel(key(l, i))} className={cx("flex w-[270px] shrink-0 snap-start rounded-[18px] transition-shadow", sel === key(l, i) && "ring-2 ring-clay-400")}>
              <div className="relative flex w-full">
                <span className="num absolute top-2.5 right-2.5 z-10 grid size-6 place-items-center rounded-full bg-ink text-[13px] font-semibold text-ivory">{i + 1}</span>
                <PlaceTile l={l} d={d} />
              </div>
            </div>
          ))}
        </div>
      )}
      {data?.pages && (
        <p className="mt-3 text-[13px] text-ink-3">
          Wikivoyage · OpenStreetMap ·{" "}
          {data.pages.map((p, i) => (
            <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="underline">{p.title}{i < data.pages.length - 1 ? ", " : ""}</a>
          ))}
        </p>
      )}
    </div>
  );
}
