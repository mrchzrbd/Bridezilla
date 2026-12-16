"use client";
import { destQuery } from "@/lib/useDest";
import { viaCache } from "@/components/SafeImg";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { MONTHS_LONG, fmtMoney, fmtNum, useT } from "@/lib/i18n";
import { useFetch } from "@/lib/useFetch";
import { uid } from "@/lib/model";
import { photoUrl, useGallery } from "@/lib/live";
import type { Hotel, Area, Rate } from "@/lib/hotels";
import { Icon } from "@/components/Icon";
import { Empty, Modal, Skeleton, Tip, cx } from "@/components/ui";
import { MapView, type MapPoint } from "@/components/MapView";
import { distKm, useTripDates } from "./decide";

/* ------------------------------------------------------------------ helpers */

/** Tripadvisor photos come as originals; ask their CDN for a card-sized copy. */
export const taImg = (u: string | null, w = 600) => (u ? `${u}?w=${w}&h=-1&s=1` : null);

const RATING_WORD = (r: number | null, tr: (en: string, fr: string) => string) =>
  r == null ? "" : r >= 4.5 ? tr("Excellent", "Excellent") : r >= 4 ? tr("Very good", "Très bien") : r >= 3.5 ? tr("Good", "Bien") : tr("Average", "Moyen");

const TYPE_FR: Record<string, string> = { Hotel: "Hôtel", Resort: "Resort", "Bed and Breakfast": "Chambre d'hôtes", Inn: "Auberge", Lodge: "Lodge", Villa: "Villa", Specialty: "Insolite", Hostel: "Auberge de jeunesse", Apartment: "Appartement", Guesthouse: "Maison d'hôtes", Motel: "Motel" };

/** Image with a fallback chain, so a card never ends up empty. */
function Img({ srcs, alt, className }: { srcs: (string | null | undefined)[]; alt: string; className?: string }) {
  const list = srcs.filter(Boolean) as string[];
  const [i, setI] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = list[i];
  return (
    <div className={cx("relative overflow-hidden bg-linen", className)}>
      {!loaded && <div className={cx("absolute inset-0", src ? "skeleton rounded-none" : "bg-grain-sage opacity-80")} />}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => { setLoaded(false); setI((n) => n + 1); }}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
          style={{ opacity: loaded ? 1 : 0 }}
        />
      )}
    </div>
  );
}

function Bubbles({ r }: { r: number }) {
  return (
    <span className="inline-flex gap-[2px]" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => {
        const f = Math.max(0, Math.min(1, r - i));
        return (
          <span key={i} className="relative inline-block size-[10px] overflow-hidden rounded-full border-[1.5px] border-[#00aa6c]">
            <span className="absolute inset-y-0 left-0 bg-[#00aa6c]" style={{ width: `${f * 100}%` }} />
          </span>
        );
      })}
    </span>
  );
}

export function otaLinks(h: Hotel, d: Destination, start: string | null, end: string | null, nights: number) {
  const q = encodeURIComponent(`${h.name} ${h.area}`);
  return {
    BookingCom: `https://www.booking.com/searchresults.html?ss=${q}&group_adults=2&no_rooms=1${start && end ? `&checkin=${start}&checkout=${end}` : ""}`,
    Agoda: `https://www.agoda.com/search?textToSearch=${q}&adults=2&rooms=1${start ? `&checkIn=${start}&los=${nights}` : ""}`,
    CtripTA: `https://www.trip.com/hotels/list?keyword=${q}&adult=2${start && end ? `&checkin=${start.replace(/-/g, "/")}&checkout=${end.replace(/-/g, "/")}` : ""}`,
    google: `https://www.google.com/travel/search?q=${q}${start && end ? `&checkin=${start}&checkout=${end}` : ""}`,
    tripadvisor: h.url,
    maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.name)}&query_place_id=&center=${h.lat},${h.lon}`,
  } as Record<string, string>;
}

const linkFor = (code: string, L: Record<string, string>) => L[code] ?? L.google;

type Sort = "fit" | "rating" | "reviews" | "price";

/* ------------------------------------------------------------------ main */

/** Live hotels: real photos and Tripadvisor scores, prices for your dates from four booking sites, price pins on a map. */
export function LiveStays({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s, update, me, toast } = useStore();
  const { start, end, nights, month } = useTripDates();
  const gallery = useGallery(d.id);
  const fallbackPics = gallery.photos.map((p) => photoUrl(p, 500));
  const { data, loading, error } = useFetch<{ areas: Area[]; source: string }>(`/api/hotels?${destQuery(d)}`);
  const areas = data?.areas ?? [];
  const [areaIx, setAreaIx] = useState(0);
  const area = areas[Math.min(areaIx, Math.max(0, areas.length - 1))];
  const hotels = useMemo(() => area?.hotels ?? [], [area]);

  const keys = hotels.slice(0, 30).map((h) => h.key).join(",");
  const rates = useFetch<{ rates: Record<string, Rate[]>; at: string }>(keys && start && end ? `/api/hotels/rates?keys=${keys}&in=${start}&out=${end}` : null);
  const best = useCallback(
    (k: string) => {
      const r = rates.data?.rates[k] ?? [];
      return r.length ? r.reduce((a, b) => (b.rate < a.rate ? b : a)) : null;
    },
    [rates.data],
  );

  // what a night "should" cost them: about 45 % of the budget goes on the room
  const target = Math.round((s.trip.budget * 0.45) / Math.max(1, nights) / 10) * 10;
  const prices = hotels.map((h) => best(h.key)?.rate).filter((x): x is number => x != null);
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const [cap, setCap] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort>("fit");
  const [types, setTypes] = useState<string[]>([]);
  const [breakfast, setBreakfast] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState<Hotel | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  useEffect(() => { setCap(null); setTypes([]); setSel(null); }, [areaIx]);

  const allTypes = useMemo(() => [...new Set(hotels.map((h) => h.type))], [hotels]);
  const romantic = (d.vibes.beach ?? 0) >= 4 || (d.vibes.romance ?? 0) >= 4;
  const score = useCallback(
    (h: Hotel) => {
      const p = best(h.key)?.rate;
      let v = (h.rating ?? 3.5) * 20 + Math.log10(h.reviews + 10) * 6;
      if (p != null) v -= Math.max(0, p - target) / Math.max(40, target) * 18;
      if (romantic && /resort|villa/i.test(h.type)) v += 3;
      if (h.labels.some((l) => /breakfast/i.test(l))) v += 1.5;
      return v;
    },
    [best, target, romantic],
  );

  const list = useMemo(() => {
    let l = hotels.filter((h) => (!types.length || types.includes(h.type)) && (!breakfast || h.labels.some((x) => /breakfast/i.test(x))));
    if (cap != null) l = l.filter((h) => { const p = best(h.key)?.rate; return p == null || p <= cap; });
    const by: Record<Sort, (a: Hotel, b: Hotel) => number> = {
      fit: (a, b) => score(b) - score(a),
      rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.reviews - a.reviews,
      reviews: (a, b) => b.reviews - a.reviews,
      price: (a, b) => (best(a.key)?.rate ?? 1e9) - (best(b.key)?.rate ?? 1e9),
    };
    return [...l].sort(by[sort]);
  }, [hotels, types, breakfast, cap, sort, score, best]);

  const points: MapPoint[] = useMemo(
    () => list.slice(0, 40).map((h) => {
      const p = best(h.key)?.rate;
      return { id: h.key, lat: h.lat, lon: h.lon, label: p != null ? fmtMoney(p, lang) : (h.rating ? `★ ${h.rating}` : h.name), sub: h.name, pill: true };
    }),
    [list, best, lang, sel],
  );

  const onPin = useCallback((k: string) => {
    setSel(k);
    document.querySelector(`[data-hotel="${k}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, []);

  const topPick = sort === "fit" && !types.length && cap == null && !breakfast ? list[0] : undefined;
  const pickWhy = (h: Hotel) => {
    const p = best(h.key)?.rate;
    const w: string[] = [];
    if (h.rating != null && h.rating >= 4.5) w.push(tr(`Rated ${h.rating.toFixed(1)} by ${fmtNum(h.reviews, lang, 0)} travellers`, `Noté ${h.rating.toFixed(1)} par ${fmtNum(h.reviews, lang, 0)} voyageurs`));
    if (p != null) w.push(p <= target ? tr(`Within your budget (about ${fmtMoney(target, lang)} a night)`, `Dans votre budget (environ ${fmtMoney(target, lang)} la nuit)`) : tr(`${fmtMoney(p - target, lang)} a night above your target, worth it for the reviews`, `${fmtMoney(p - target, lang)} la nuit au-dessus de la cible, justifié par les avis`));
    if (h.labels.some((l) => /breakfast/i.test(l))) w.push(tr("Breakfast included", "Petit-déjeuner inclus"));
    if (/resort|villa/i.test(h.type)) w.push(tr("A resort: pool, spa and room service on site", "Un resort : piscine, spa et room service sur place"));
    return w.slice(0, 4);
  };
  const pMin = prices.length ? Math.min(...prices) : 0;
  const bin = Math.max(5, Math.ceil((maxPrice - pMin) / 24));
  const hist = Array.from({ length: Math.max(1, Math.ceil((maxPrice - pMin + 1) / bin)) }, (_, i) => prices.filter((p) => p >= pMin + i * bin && p < pMin + (i + 1) * bin).length);
  const histMax = Math.max(1, ...hist);

  const toggleCompare = (k: string) => setCompare((c) => (c.includes(k) ? c.filter((x) => x !== k) : [...c, k].slice(-3)));

  const save = (h: Hotel) => {
    if (!me) return;
    if (s.items.some((i) => i.destId === d.id && i.title === h.name)) return toast({ text: tr("Already in your trip", "Déjà dans le voyage") });
    const p = best(h.key);
    update(
      (prev) => ({
        ...prev,
        items: [...prev.items, { id: uid(), kind: "stay", title: h.name, status: "shortlisted", destId: d.id, date: start ?? undefined, endDate: end ?? undefined, cost: p ? Math.round(p.rate * nights) : undefined, link: h.url, lat: h.lat, lon: h.lon, notes: p ? `${fmtMoney(p.rate, "en")}/night on ${p.name} (checked ${new Date().toLocaleDateString("en-GB")})` : undefined, likes: [me.id], createdBy: me.id, updatedAt: new Date().toISOString() }],
      }),
      { en: `shortlisted ${h.name}`, fr: `a présélectionné ${h.name}` },
    );
    toast({ text: tr(`${h.name} is on your trip`, `${h.name} est dans le voyage`), tone: "success" });
  };

  if (loading) {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-36" />)}</div>
        <Skeleton className="h-[520px]" />
      </div>
    );
  }
  if (error || !areas.length) {
    return <Empty icon="bed" title={tr("Live hotel prices are not available for this place right now", "Les prix d'hôtels en direct ne sont pas disponibles ici pour l'instant")} body={tr("The guide's own picks are just below.", "Les adresses du guide sont juste en dessous.")} />;
  }

  const cmp = compare.map((k) => hotels.find((h) => h.key === k)).filter(Boolean) as Hotel[];
  const fmtD = (iso: string) => new Date(iso + "T12:00").toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short" });

  return (
    <div>
      {/* toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {areas.length > 1 && (
          <div className="flex rounded-full bg-linen p-1">
            {areas.map((a, i) => (
              <button key={a.page} onClick={() => setAreaIx(i)} className={cx("rounded-full px-3 py-1 text-[13px] font-semibold", i === areaIx ? "bg-white shadow-[var(--shadow-1)]" : "text-ink-3")}>
                {a.page} <span className="num opacity-50">{a.total}</span>
              </button>
            ))}
          </div>
        )}
        <span className="flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-[12.5px] font-semibold text-ivory">
          <Icon name="calendar" size={14} />
          {start && end ? `${fmtD(start)} → ${fmtD(end)} · ${nights} ${tr("nights", "nuits")}` : tr("Set your dates in the trip to see prices", "Indiquez vos dates pour voir les prix")}
        </span>
        <span className="flex-1" />
        <label className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink-3">
          {tr("Sort", "Trier")}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field !h-8 !w-auto !py-0 !text-[13px]">
            <option value="fit">{tr("Best for you two", "Le mieux pour vous")}</option>
            <option value="rating">{tr("Top rated", "Mieux notés")}</option>
            <option value="reviews">{tr("Most reviewed", "Plus d'avis")}</option>
            <option value="price">{tr("Cheapest", "Moins chers")}</option>
          </select>
        </label>
      </div>
      <div className="scroll-x mb-4 flex items-center gap-2">
        {allTypes.length > 1 && allTypes.map((t) => (
          <button key={t} className="chip !h-8 !text-[12.5px]" aria-pressed={types.includes(t)} onClick={() => setTypes((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}>
            {lang === "fr" ? TYPE_FR[t] ?? t : t} <span className="num opacity-50">{hotels.filter((h) => h.type === t).length}</span>
          </button>
        ))}
        <button className="chip !h-8 !text-[12.5px]" aria-pressed={breakfast} onClick={() => setBreakfast((b) => !b)}>☕ {tr("Breakfast included", "Petit-déj inclus")}</button>
      </div>

      {start && end && (
        <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-3">
          <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-[#00aa6c]" /> {tr("Live prices per room per night, taxes may be extra", "Prix en direct par chambre et par nuit, taxes parfois en plus")}</span>
          <span>{tr(`Your budget points to about ${fmtMoney(target, lang)} a night`, `Votre budget vise environ ${fmtMoney(target, lang)} la nuit`)}</span>
          {rates.loading && <span className="flex items-center gap-1"><span className="skeleton inline-block h-2 w-10" /> {tr("checking 4 booking sites…", "on interroge 4 sites…")}</span>}
        </p>
      )}

      {topPick && (
        <button onClick={() => setOpen(topPick)} className="group mb-5 grid w-full overflow-hidden rounded-[22px] bg-ink text-left text-ivory md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <span className="relative block h-56 md:h-full md:min-h-[260px]">
            <Img srcs={[taImg(topPick.image), fallbackPics[0]]} alt={topPick.name} className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-[1.03]" />
            <span className="absolute top-3 left-3 rounded-full bg-clay-500 px-2.5 py-1 text-[12px] font-bold text-white">{tr("Our pick for you two", "Notre choix pour vous deux")}</span>
          </span>
          <span className="flex flex-col p-6">
            <span className="display text-[28px] leading-tight md:text-[32px]">{topPick.name}</span>
            <span className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ivory/80">
              {topPick.rating != null && <span className="num rounded-md bg-[#00aa6c] px-1.5 py-0.5 font-semibold text-white">{topPick.rating.toFixed(1)}</span>}
              {topPick.rating != null && RATING_WORD(topPick.rating, tr)} · {fmtNum(topPick.reviews, lang, 0)} {tr("reviews", "avis")} · {lang === "fr" ? TYPE_FR[topPick.type] ?? topPick.type : topPick.type}
            </span>
            <span className="mt-4 space-y-1.5 text-[13.5px]">
              {pickWhy(topPick).map((w) => <span key={w} className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-clay-300" />{w}</span>)}
            </span>
            {best(topPick.key) && (
              <span className="mt-auto flex items-end justify-between gap-3 pt-5">
                <span>
                  <span className="display num block text-[40px] leading-none">{fmtMoney(best(topPick.key)!.rate, lang)}<span className="text-[14px] text-ivory/60"> /{tr("night", "nuit")}</span></span>
                  <span className="text-[12px] text-ivory/60">{best(topPick.key)!.name} · {fmtMoney(best(topPick.key)!.rate * nights, lang)} {tr(`for ${nights} nights`, `pour ${nights} nuits`)}</span>
                </span>
                <span className="btn btn-sm bg-ivory text-ink">{tr("See all prices", "Tous les prix")}</span>
              </span>
            )}
          </span>
        </button>
      )}

      {prices.length > 4 && (
        <div className="mb-4 rounded-[16px] bg-linen/60 px-4 pt-3 pb-2">
          <div className="flex h-12 items-end gap-[2px]">
            {hist.map((n, i) => {
              const lo = pMin + i * bin;
              const inRange = cap == null || lo <= cap;
              return <span key={i} className={cx("flex-1 rounded-t-[3px] transition-colors", inRange ? "bg-clay-400" : "bg-sand")} style={{ height: `${8 + (n / histMax) * 92}%` }} title={`${fmtMoney(lo, lang)}–${fmtMoney(lo + bin, lang)}: ${n}`} />;
            })}
          </div>
          <input type="range" min={pMin} max={maxPrice} step={5} value={cap ?? maxPrice} onChange={(e) => setCap(Number(e.target.value))} className="-mt-1 w-full accent-[var(--color-clay-500)]" aria-label={tr("Maximum price per night", "Prix maximum par nuit")} />
          <p className="flex justify-between text-[11.5px] text-ink-3"><span className="num">{fmtMoney(pMin, lang)}</span><span>{tr(`Up to ${fmtMoney(cap ?? maxPrice, lang)} a night · ${list.length} places`, `Jusqu'à ${fmtMoney(cap ?? maxPrice, lang)} la nuit · ${list.length} adresses`)}</span><span className="num">{fmtMoney(maxPrice, lang)}</span></p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* list */}
        <div className="scroll-x flex gap-3 lg:grid lg:max-h-[760px] lg:auto-rows-max lg:grid-cols-2 lg:content-start lg:overflow-y-auto lg:pr-1" style={{ scrollSnapType: "x mandatory" }}>
          {list.length === 0 && <p className="p-6 text-[14px] text-ink-3">{tr("Nothing matches: loosen a filter.", "Rien ne correspond : relâchez un filtre.")}</p>}
          {list.map((h, i) => {
            const p = best(h.key);
            const allR = rates.data?.rates[h.key] ?? [];
            const top = sort === "fit" && i < 3;
            return (
              <article
                key={h.key}
                data-hotel={h.key}
                onMouseEnter={() => setSel(h.key)}
                className={cx("flex w-[290px] shrink-0 cursor-pointer flex-col overflow-hidden rounded-[16px] min-h-max border bg-white transition-shadow sm:w-[320px] lg:w-auto", sel === h.key ? "border-clay-400 shadow-[var(--shadow-2)]" : "border-line")}
                style={{ scrollSnapAlign: "start" }}
                onClick={() => setOpen(h)}
              >
                <div className="relative">
                  <Img srcs={[taImg(h.image), h.image ? viaCache(taImg(h.image)!) : null, fallbackPics[i % Math.max(1, fallbackPics.length)]]} alt={h.name} className="h-44 w-full" />
                  {top && <span className="absolute top-2 left-2 rounded-full bg-clay-500 px-2 py-0.5 text-[11px] font-bold text-white">{tr(`Pick #${i + 1}`, `Choix n°${i + 1}`)}</span>}
                </div>
                <div className="flex min-w-0 flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold">{h.name}</h3>
                    <Tip text={compare.includes(h.key) ? tr("In comparison", "Dans le comparateur") : tr("Compare", "Comparer")}>
                      <button onClick={(e) => { e.stopPropagation(); toggleCompare(h.key); }} className={cx("grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-bold", compare.includes(h.key) ? "bg-ink text-white" : "bg-linen text-ink-2")} aria-label={tr("Compare", "Comparer")}>
                        {compare.includes(h.key) ? compare.indexOf(h.key) + 1 : "⇄"}
                      </button>
                    </Tip>
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-ink-3">
                    {h.rating != null && (
                      <span className="flex items-center gap-1 font-semibold text-ink">
                        {h.rating.toFixed(1)} <Bubbles r={h.rating} /> <span className="font-normal text-ink-3">{RATING_WORD(h.rating, tr)}</span>
                      </span>
                    )}
                    <span className="num">{fmtNum(h.reviews, lang, 0)} {tr("reviews", "avis")}</span>
                    <span>· {lang === "fr" ? TYPE_FR[h.type] ?? h.type : h.type}</span>
                  </p>
                  {h.labels.length > 0 && <p className="mt-1 text-[12px] font-medium text-sage-700">{h.labels.map((l) => (/breakfast/i.test(l) ? tr("☕ Breakfast included", "☕ Petit-déj inclus") : l)).join(" · ")}</p>}
                  <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                    {p ? (
                      <div>
                        <p className="num text-[20px] leading-none font-bold">{fmtMoney(p.rate, lang)}<span className="text-[12px] font-medium text-ink-3"> /{tr("night", "nuit")}</span></p>
                        <p className="mt-1 text-[11.5px] text-ink-3">{p.name}{allR.length > 1 ? tr(", the cheapest", ", le moins cher") : ""}</p>
                        <p className="num text-[11.5px] text-ink-3">{fmtMoney(p.rate * nights, lang)} {tr(`for ${nights} nights`, `pour ${nights} nuits`)}</p>
                      </div>
                    ) : rates.loading ? (
                      <span className="skeleton h-6 w-24" />
                    ) : (
                      <span className="text-[12px] text-ink-3">{start ? tr("No price for these dates", "Pas de prix à ces dates") : ""}</span>
                    )}
                    <span className="shrink-0 rounded-full bg-linen px-2.5 py-1 text-[12px] font-semibold">{tr("Details", "Détails")}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* map with price pins */}
        <div className="lg:sticky lg:top-32 lg:self-start">
          <MapView points={points} onSelect={onPin} selected={sel} maxZoom={14} className="h-[340px] lg:h-[760px]" />
          <p className="mt-1.5 text-[11.5px] text-ink-3">
            {tr("Tap a price to see the hotel.", "Touchez un prix pour voir l'hôtel.")} {tr("Hotels, scores and photos: Tripadvisor. Prices: Booking.com, Trip.com, Agoda, Vio via Xotelo.", "Hôtels, notes et photos : Tripadvisor. Prix : Booking.com, Trip.com, Agoda, Vio via Xotelo.")}
          </p>
        </div>
      </div>

      {cmp.length > 0 && <Compare hotels={cmp} best={best} rates={rates.data?.rates ?? {}} d={d} onRemove={toggleCompare} onSave={save} />}

      <HotelSheet hotel={open} onClose={() => setOpen(null)} d={d} rates={open ? rates.data?.rates[open.key] ?? [] : []} loadingRates={rates.loading} month={month} onSave={save} fallback={fallbackPics[0]} inCompare={!!open && compare.includes(open.key)} onCompare={() => open && toggleCompare(open.key)} />
    </div>
  );
}

/* ------------------------------------------------------------------ compare */

function Compare({ hotels, best, rates, d, onRemove, onSave }: { hotels: Hotel[]; best: (k: string) => Rate | null; rates: Record<string, Rate[]>; d: Destination; onRemove: (k: string) => void; onSave: (h: Hotel) => void }) {
  const { tr, lang } = useT();
  const { nights } = useTripDates();
  const centre: [number, number] = d.photoAt ?? [d.lat, d.lon];
  const vals = hotels.map((h) => ({ h, p: best(h.key)?.rate ?? null, n: rates[h.key]?.length ?? 0, km: distKm(centre[0], centre[1], h.lat, h.lon) }));
  const minP = Math.min(...vals.map((v) => v.p ?? 1e9));
  const maxR = Math.max(...vals.map((v) => v.h.rating ?? 0));
  const rows: { label: string; cell: (v: (typeof vals)[number]) => React.ReactNode; win?: (v: (typeof vals)[number]) => boolean }[] = [
    { label: tr("Score", "Note"), cell: (v) => (v.h.rating != null ? <span className="flex items-center gap-1.5">{v.h.rating.toFixed(1)} <Bubbles r={v.h.rating} /></span> : "—"), win: (v) => v.h.rating === maxR },
    { label: tr("Reviews", "Avis"), cell: (v) => fmtNum(v.h.reviews, lang, 0) },
    { label: tr("Per night", "Par nuit"), cell: (v) => (v.p != null ? fmtMoney(v.p, lang) : "—"), win: (v) => v.p === minP },
    { label: tr(`${nights} nights`, `${nights} nuits`), cell: (v) => (v.p != null ? fmtMoney(v.p * nights, lang) : "—"), win: (v) => v.p === minP },
    { label: tr("Type", "Type"), cell: (v) => (lang === "fr" ? TYPE_FR[v.h.type] ?? v.h.type : v.h.type) },
    { label: tr("Breakfast", "Petit-déj"), cell: (v) => (v.h.labels.some((l) => /breakfast/i.test(l)) ? "✓" : "—") },
    { label: tr("To the centre", "Au centre"), cell: (v) => `${fmtNum(v.km, lang, v.km < 10 ? 1 : 0)} km` },
  ];
  return (
    <div className="mt-6 overflow-x-auto rounded-[18px] border border-line bg-white">
      <table className="w-full min-w-[520px] text-[13.5px]">
        <thead>
          <tr>
            <th className="w-28 p-3 text-left text-[12px] font-semibold text-ink-3">{tr("Side by side", "Côte à côte")}</th>
            {vals.map((v) => (
              <th key={v.h.key} className="p-3 text-left align-top">
                <Img srcs={[taImg(v.h.image, 400)]} alt={v.h.name} className="mb-2 h-24 w-full rounded-[10px]" />
                <p className="line-clamp-2 font-semibold">{v.h.name}</p>
                <button onClick={() => onRemove(v.h.key)} className="mt-1 text-[12px] font-medium text-ink-3 underline">{tr("Remove", "Retirer")}</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-line">
              <td className="p-3 text-[12.5px] text-ink-3">{r.label}</td>
              {vals.map((v) => (
                <td key={v.h.key} className={cx("num p-3", r.win?.(v) && vals.length > 1 && "font-bold text-sage-700")}>{r.cell(v)}</td>
              ))}
            </tr>
          ))}
          <tr className="border-t border-line">
            <td />
            {vals.map((v) => (
              <td key={v.h.key} className="p-3"><button className="btn btn-secondary btn-sm" onClick={() => onSave(v.h)}><Icon name="plus" size={14} /> {tr("Shortlist", "Présélectionner")}</button></td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ one hotel */

function HotelSheet({ hotel, onClose, d, rates, loadingRates, month, onSave, fallback, inCompare, onCompare }: { hotel: Hotel | null; onClose: () => void; d: Destination; rates: Rate[]; loadingRates: boolean; month: number; onSave: (h: Hotel) => void; fallback?: string; inCompare: boolean; onCompare: () => void }) {
  const { tr, lang } = useT();
  const { start, end, nights } = useTripDates();
  const h = hotel;
  const L = h ? otaLinks(h, d, start, end, nights) : {};
  const sorted = [...rates].sort((a, b) => a.rate - b.rate);
  const spread = sorted.length > 1 ? sorted[sorted.length - 1].rate - sorted[0].rate : 0;
  return (
    <Modal open={!!h} onClose={onClose} size="lg" title={h?.name}>
      {h && (
        <div className="space-y-5">
          <Img srcs={[taImg(h.image, 1200), fallback]} alt={h.name} className="h-56 w-full rounded-[14px] md:h-72" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px]">
            {h.rating != null && <span className="flex items-center gap-1.5 font-semibold">{h.rating.toFixed(1)} <Bubbles r={h.rating} /> {RATING_WORD(h.rating, tr)}</span>}
            <span className="num text-ink-3">{fmtNum(h.reviews, lang, 0)} {tr("Tripadvisor reviews", "avis Tripadvisor")}</span>
            <span className="text-ink-3">{lang === "fr" ? TYPE_FR[h.type] ?? h.type : h.type} · {h.area}</span>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-semibold text-ink-3">{start && end ? tr(`Prices for ${nights} nights, 2 adults, live`, `Prix pour ${nights} nuits, 2 adultes, en direct`) : tr("Set your dates to see prices", "Indiquez vos dates pour voir les prix")}</p>
            {loadingRates ? (
              <div className="space-y-2"><Skeleton className="h-11" /><Skeleton className="h-11" /></div>
            ) : sorted.length ? (
              <ul className="divide-y divide-line overflow-hidden rounded-[14px] border border-line">
                {sorted.map((r, i) => (
                  <li key={r.code}>
                    <a href={linkFor(r.code, L)} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-2.5 hover:bg-linen/60">
                      <span className="flex-1 font-semibold">{r.name}</span>
                      {i === 0 && sorted.length > 1 && <span className="rounded-full bg-sage-100 px-2 py-0.5 text-[11.5px] font-bold text-sage-800">{tr("Cheapest", "Le moins cher")}</span>}
                      <span className="num text-right">
                        <span className="text-[16px] font-bold">{fmtMoney(r.rate, lang)}</span>
                        <span className="block text-[11.5px] text-ink-3">{fmtMoney(r.rate * nights, lang)} {tr("total", "au total")}</span>
                      </span>
                      <Icon name="external" size={14} className="text-ink-3" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13.5px] text-ink-2">{tr("No site has rooms at these dates. Try the calendar below for other days.", "Aucun site n'a de chambre à ces dates. Essayez d'autres jours avec le calendrier.")}</p>
            )}
            {spread > 5 && <p className="mt-2 text-[12.5px] font-medium text-sage-700">{tr(`Booking on the cheapest site saves ${fmtMoney(spread * nights, lang)} over the dearest.`, `Réserver sur le site le moins cher fait économiser ${fmtMoney(spread * nights, lang)}.`)}</p>}
          </div>

          {end && <PriceCalendar hotelKey={h.key} out={end} month={month} start={start} />}

          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <button className="btn btn-primary" onClick={() => onSave(h)}><Icon name="plus" size={16} /> {tr("Shortlist for our trip", "Présélectionner")}</button>
            <button className="btn btn-secondary" onClick={onCompare}>{inCompare ? tr("In comparison ✓", "Dans le comparateur ✓") : tr("Compare", "Comparer")}</button>
            <a className="btn btn-ghost" href={h.url} target="_blank" rel="noreferrer">{tr("All reviews & photos", "Tous les avis et photos")} <Icon name="external" size={14} /></a>
            <a className="btn btn-ghost" href={`https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lon}`} target="_blank" rel="noreferrer">Maps <Icon name="external" size={14} /></a>
            <a className="btn btn-ghost" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(h.name + " room tour")}`} target="_blank" rel="noreferrer">{tr("Room tour videos", "Visites en vidéo")} <Icon name="external" size={14} /></a>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Cheap, usual and pricey check-in days for one hotel around the trip month. */
function PriceCalendar({ hotelKey, out, month, start }: { hotelKey: string; out: string; month: number; start: string | null }) {
  const { tr, lang } = useT();
  const { data, loading } = useFetch<{ cheap: string[]; average: string[]; high: string[] }>(`/api/hotels/calendar?key=${hotelKey}&out=${out}`);
  const year = start ? Number(start.slice(0, 4)) : new Date().getFullYear() + (new Date().getMonth() + 1 > month ? 1 : 0);
  const months = [month, (month % 12) + 1];
  const level = useMemo(() => {
    const m = new Map<string, "cheap" | "average" | "high">();
    data?.cheap.forEach((x) => m.set(x, "cheap"));
    data?.average.forEach((x) => m.set(x, "average"));
    data?.high.forEach((x) => m.set(x, "high"));
    return m;
  }, [data]);
  if (loading) return <Skeleton className="h-48" />;
  if (!data || !level.size) return null;
  const tone = { cheap: "bg-sage-500 text-white", average: "bg-sand text-ink", high: "bg-clay-400 text-white" } as const;
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-ink-3">{tr("Cheaper days to arrive", "Les jours d'arrivée les moins chers")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {months.map((m) => {
          const y = m < month ? year + 1 : year;
          const first = new Date(Date.UTC(y, m - 1, 1));
          const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
          const pad = (first.getUTCDay() + 6) % 7;
          return (
            <div key={m}>
              <p className="mb-1.5 text-[13px] font-semibold">{MONTHS_LONG[lang][m - 1]} {y}</p>
              <div className="grid grid-cols-7 gap-1 text-center text-[11.5px]">
                {(lang === "fr" ? "LMMJVSD" : "MTWTFSS").split("").map((c, i) => <span key={i} className="text-ink-3">{c}</span>)}
                {Array.from({ length: pad }, (_, i) => <span key={"p" + i} />)}
                {Array.from({ length: days }, (_, i) => {
                  const iso = `${y}-${String(m).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
                  const l = level.get(iso);
                  return (
                    <span key={iso} className={cx("num grid h-8 place-items-center rounded-[6px]", l ? tone[l] : "bg-linen/50 text-ink-3", iso === start && "ring-2 ring-ink ring-offset-1")}>
                      {i + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 flex flex-wrap gap-3 text-[11.5px] text-ink-3">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-[3px] bg-sage-500" /> {tr("cheaper", "moins cher")}</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-[3px] bg-sand" /> {tr("usual", "normal")}</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-[3px] bg-clay-400" /> {tr("pricier", "plus cher")}</span>
        {start && <span className="flex items-center gap-1"><span className="size-2.5 rounded-[3px] ring-2 ring-ink" /> {tr("your arrival", "votre arrivée")}</span>}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ split stay */

const SPLIT_TONES = ["#c2643c", "#6f8f78", "#d9a441", "#2f3a33"];

/** Two bases are often better than one: share the nights between the guide's areas and see the hotel bill. */
export function SplitStay({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { nights } = useTripDates();
  const { data } = useFetch<{ areas: Area[] }>(`/api/hotels?${destQuery(d)}`);
  const places = d.guidePages.slice(0, 3);
  const [split, setSplit] = useState<number[]>(() => {
    const n = places.length;
    const base = Math.floor(nights / n);
    return places.map((_, i) => base + (i < nights - base * n ? 1 : 0));
  });
  if (places.length < 2) return null;
  const level = s.trip.level;
  const night = (page: string) => {
    const a = data?.areas.find((x) => x.page === page);
    const n = a?.hotels.length ?? 0;
    return { est: Math.round(d.dailyCost[level] * 0.55), hotels: n };
  };
  const total = split.reduce((a, b) => a + b, 0);
  const move = (i: number, delta: number) => {
    const j = i === split.length - 1 ? i - 1 : i + 1;
    if (split[i] + delta < 1 || split[j] - delta < 1) return;
    setSplit(split.map((v, k) => (k === i ? v + delta : k === j ? v - delta : v)));
  };
  const bill = split.reduce((a, n, i) => a + n * night(places[i]).est, 0);
  return (
    <div className="rounded-[22px] border border-line bg-white p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="display text-[24px] leading-none">{tr("Split your stay", "Partagez votre séjour")}</p>
        <p className="text-[13px] text-ink-3">{tr(`${total} nights, ${places.length} bases, one transfer between each`, `${total} nuits, ${places.length} étapes, un transfert entre chaque`)}</p>
      </div>
      <div className="mt-5 flex h-14 overflow-hidden rounded-[14px]">
        {split.map((n, i) => (
          <div key={places[i]} className="relative flex items-center justify-center text-white transition-[flex-grow] duration-500" style={{ flexGrow: n, background: SPLIT_TONES[i] }}>
            <span className="truncate px-2 text-[13px] font-semibold">{places[i]} · {n}</span>
            {i < split.length - 1 && <span className="absolute top-1/2 right-0 z-10 grid size-7 translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow"><Icon name="car" size={13} /></span>}
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {places.map((p, i) => (
          <div key={p} className="flex items-center gap-3 rounded-[14px] bg-linen/60 p-3">
            <span className="size-3 shrink-0 rounded-full" style={{ background: SPLIT_TONES[i] }} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{p}</span>
              <span className="num text-[12px] text-ink-3">≈ {fmtMoney(night(p).est, lang)}/{tr("night", "nuit")}{night(p).hotels ? ` · ${night(p).hotels} ${tr("hotels live", "hôtels en direct")}` : ""}</span>
            </span>
            <button className="grid size-8 place-items-center rounded-full bg-white" onClick={() => move(i, -1)} aria-label={tr("One night less", "Une nuit de moins")}><Icon name="minus" size={14} /></button>
            <span className="num w-5 text-center font-semibold">{split[i]}</span>
            <button className="grid size-8 place-items-center rounded-full bg-white" onClick={() => move(i, 1)} aria-label={tr("One night more", "Une nuit de plus")}><Icon name="plus" size={14} /></button>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[13.5px]">
        <span className="font-semibold">{tr("Hotels, about ", "Hôtels, environ ")}{fmtMoney(bill, lang)}</span>
        <span className="text-ink-3">{tr(" for the whole stay at your style. Tip: end in the calmest place, to fly home rested.", " pour tout le séjour, à votre style. Astuce : finissez au plus calme, pour rentrer reposés.")}</span>
      </p>
    </div>
  );
}
