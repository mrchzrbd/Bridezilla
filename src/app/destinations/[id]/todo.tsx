"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { dname } from "@/lib/logic";
import { useFetch } from "@/lib/useFetch";
import { uid, type ItemKind } from "@/lib/model";
import type { Listing } from "@/lib/wikivoyage";
import { experienceLinks } from "@/lib/links";
import { Icon, type IconName } from "@/components/Icon";
import { Empty, Modal, Skeleton, cx } from "@/components/ui";
import { MapView, type MapPoint } from "@/components/MapView";
import { SourceLine } from "@/components/Trust";
import type { Sight, Spot } from "@/app/api/todo/route";
import { commonsThumb, useTripDates } from "./decide";

type Cat = "sights" | "nature" | "activities" | "restaurants" | "cafes" | "bars" | "shopping" | "dishes";

export interface Thing {
  key: string;
  cat: Cat;
  name: string;
  desc: string;
  image: string | null;
  lat?: number;
  lon?: number;
  fame?: number;
  tier?: Listing["tier"];
  price?: string;
  hours?: string;
  website?: string;
  phone?: string;
  address?: string;
  cuisine?: string;
  kindLabel?: string;
  outdoor?: boolean;
  veggie?: boolean;
  wiki?: string | null;
  src: "guide" | "wikidata" | "osm" | "editorial";
}

const CATS: { k: Cat; icon: IconName; en: string; fr: string; tone: string }[] = [
  { k: "sights", icon: "star", en: "Sights & monuments", fr: "Sites et monuments", tone: "bg-ink" },
  { k: "nature", icon: "wave", en: "Beaches & nature", fr: "Plages et nature", tone: "bg-sage-700" },
  { k: "activities", icon: "ticket", en: "Activities", fr: "Activités", tone: "bg-clay-600" },
  { k: "restaurants", icon: "fork", en: "Restaurants", fr: "Restaurants", tone: "bg-[#5d4310]" },
  { k: "cafes", icon: "sun", en: "Cafés & sweet", fr: "Cafés et douceurs", tone: "bg-ochre" },
  { k: "bars", icon: "sparkle", en: "Bars & nights out", fr: "Bars et sorties", tone: "bg-[#2b2d42]" },
  { k: "shopping", icon: "gift", en: "Markets & shopping", fr: "Marchés et boutiques", tone: "bg-clay-500" },
  { k: "dishes", icon: "fork", en: "Dishes to try", fr: "Plats à goûter", tone: "bg-sage-600" },
];

const NATURE = /\b(beach|plage|waterfall|falls|lake|mountain|mount|volcano|rice|terrace|forest|jungle|garden|bay|cove|island|cave|reef|hike|trail|river|spring|national park|valley|cliff|canyon|lagoon|dune|glacier|fjord|nature|snorkel|dive|sanctuary)\b/i;
const NATURE_TYPE = /river|lake|mountain|volcano|beach|waterfall|forest|park|garden|island|bay|cave|reserve|valley|reef|cliff|sanctuary|lagoon|glacier|fjord|peak|hill|canyon|spring/i;
const CAFE = /\b(caf[eé]|coffee|kopi|bakery|boulangerie|p[aâ]tisserie|gelat|ice cream|glacier|juice|brunch|tea ?room|salon de th[eé]|smoothie|dessert)\b/i;

const KIND_ITEM: Record<Cat, ItemKind> = { sights: "activity", nature: "activity", activities: "activity", restaurants: "food", cafes: "food", bars: "food", shopping: "other", dishes: "food" };

interface TodoData { pages: { page: string; lat: number; lon: number }[]; listings: (Listing & { fame?: number })[]; sights: Sight[]; spots: Spot[] }

/** One list of everything there is to do, from the guide, Wikidata, OpenStreetMap and the editorial picks. */
export function useThings(d: Destination) {
  const { lang } = useT();
  const q = useFetch<TodoData>(`/api/todo?dest=${d.id}`);
  const things = useMemo(() => {
    const out: Thing[] = [];
    const seen = new Set<string>();
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
    const push = (t: Thing) => {
      const n = norm(t.name);
      if (!n || seen.has(n)) return;
      seen.add(n);
      out.push(t);
    };
    const data = q.data;
    for (const l of data?.listings ?? []) {
      const text = `${l.name} ${l.description}`;
      const cat: Cat | null =
        l.kind === "see" ? (NATURE.test(l.name) ? "nature" : "sights")
        : l.kind === "do" ? (NATURE.test(l.name) && !/class|course|tour|massage|spa/i.test(text) ? "nature" : "activities")
        : l.kind === "eat" ? (CAFE.test(l.name) ? "cafes" : "restaurants")
        : l.kind === "drink" ? (CAFE.test(l.name) ? "cafes" : "bars")
        : l.kind === "buy" ? "shopping" : null;
      if (!cat) continue;
      push({ key: `g:${l.page}:${l.name}`, cat, name: l.name, desc: l.description, image: l.image ?? null, lat: l.lat, lon: l.lon, fame: l.fame, tier: l.tier, price: l.price, hours: l.hours, website: l.url, address: l.address, src: "guide" });
    }
    for (const s of data?.sights ?? []) {
      const cat: Cat = s.types.some((t) => NATURE_TYPE.test(t)) ? "nature" : "sights";
      push({ key: `w:${s.id}`, cat, name: s.name[lang], desc: s.desc[lang], image: s.image, lat: s.lat, lon: s.lon, fame: s.fame, kindLabel: s.types[0], wiki: s.wiki, src: "wikidata" });
    }
    for (const h of d.highlights ?? []) push({ key: `e:h:${h}`, cat: NATURE.test(h) ? "nature" : "sights", name: h, desc: "", image: null, src: "editorial", fame: 30 });
    for (const a of d.activities ?? []) push({ key: `e:a:${a}`, cat: NATURE.test(a) && !/class|massage/i.test(a) ? "nature" : "activities", name: a, desc: "", image: null, src: "editorial", fame: 25 });
    for (const s of data?.spots ?? []) {
      const cat: Cat = s.kind === "restaurant" ? "restaurants" : s.kind === "cafe" || s.kind === "icecream" ? "cafes" : s.kind === "market" ? "shopping" : "bars";
      push({ key: `o:${s.id}`, cat, name: s.name, desc: "", image: null, lat: s.lat, lon: s.lon, hours: s.hours, website: s.website, phone: s.phone, cuisine: s.cuisine, outdoor: s.outdoor, veggie: s.veggie, kindLabel: s.kind === "nightclub" ? "club" : s.kind === "icecream" ? "gelato" : undefined, src: "osm" });
    }
    for (const f of d.foods ?? []) push({ key: `e:f:${f}`, cat: "dishes", name: f, desc: "", image: null, src: "editorial" });
    for (const s of d.shopping ?? []) push({ key: `e:s:${s}`, cat: "shopping", name: s, desc: "", image: null, src: "editorial" });
    const score = (t: Thing) => (t.image ? 1000 : 0) + (t.fame ?? 0) * 10 + (t.src === "guide" ? 60 : t.src === "editorial" ? 50 : 0) + (t.desc ? 20 : 0) + (t.website ? 6 : 0) + (t.hours ? 4 : 0) + (t.cuisine ? 3 : 0);
    return out.sort((a, b) => score(b) - score(a));
  }, [q.data, d, lang]);
  return { ...q, things, pages: q.data?.pages ?? [] };
}

/* ================================================================== likes, shared by both */

export function useWant(d: Destination) {
  const { s, me, update } = useStore();
  const items = s.items.filter((i) => i.destId === d.id);
  const find = (t: Thing) => items.find((i) => i.title === t.name);
  const toggle = (t: Thing) => {
    if (!me) return;
    const it = find(t);
    if (!it) {
      update(
        (p) => ({ ...p, items: [...p.items, { id: uid(), kind: KIND_ITEM[t.cat], title: t.name, status: "idea", destId: d.id, lat: t.lat, lon: t.lon, link: t.website, likes: [me.id], createdBy: me.id, updatedAt: new Date().toISOString() }] }),
        { en: `wants to do “${t.name}”`, fr: `a envie de « ${t.name} »` },
      );
      return;
    }
    const on = it.likes.includes(me.id);
    update((p) => ({ ...p, items: p.items.map((i) => (i.id === it.id ? { ...i, likes: on ? i.likes.filter((x) => x !== me.id) : [...i.likes, me.id], updatedAt: new Date().toISOString() } : i)) }));
  };
  const state = (t: Thing) => {
    const it = find(t);
    return { mine: !!(me && it?.likes.includes(me.id)), both: (it?.likes.length ?? 0) >= 2, theirs: !!(it && it.likes.some((x) => x !== me?.id)) };
  };
  return { toggle, state };
}

const fameWord = (n: number | undefined, tr: (en: string, fr: string) => string) =>
  n == null ? null : n >= 40 ? tr("World famous", "Célèbre dans le monde") : n >= 15 ? tr("Well known", "Très connu") : n >= 6 ? tr("Known locally", "Connu localement") : null;

/* ================================================================== the section */

export function ThingsToDo({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { things, loading, error, pages } = useThings(d);
  const want = useWant(d);
  const [cat, setCat] = useState<Cat>("sights");
  const [q, setQ] = useState("");
  const [tier, setTier] = useState<"all" | "budget" | "mid" | "splurge">("all");
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [onlyPhotos, setOnlyPhotos] = useState(false);
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<Thing | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [swipe, setSwipe] = useState(false);

  const byCat = useMemo(() => {
    const m = new Map<Cat, Thing[]>();
    for (const c of CATS) m.set(c.k, []);
    for (const t of things) m.get(t.cat)!.push(t);
    return m;
  }, [things]);
  // start on the first category that has something
  useEffect(() => {
    if (!byCat.get(cat)?.length) {
      const first = CATS.find((c) => byCat.get(c.k)!.length);
      if (first) setCat(first.k);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byCat]);

  const cuisines = useMemo(() => {
    const c = new Map<string, number>();
    for (const t of byCat.get("restaurants") ?? []) for (const x of (t.cuisine ?? "").split(", ").filter(Boolean)) c.set(x, (c.get(x) ?? 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k);
  }, [byCat]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (byCat.get(cat) ?? []).filter(
      (x) =>
        (!t || `${x.name} ${x.desc} ${x.cuisine ?? ""}`.toLowerCase().includes(t)) &&
        (tier === "all" || x.tier === tier) &&
        (!cuisine || (x.cuisine ?? "").includes(cuisine)) &&
        (!onlyPhotos || x.image),
    );
  }, [byCat, cat, q, tier, cuisine, onlyPhotos]);
  const shown = more ? list : list.slice(0, 12);
  const points: MapPoint[] = list.filter((x) => x.lat != null).slice(0, 80).map((x, i) => ({ id: x.key, lat: x.lat!, lon: x.lon!, label: x.name, tone: hover === x.key ? "clay" : i < 12 ? "ink" : "muted" }));
  const C = CATS.find((c) => c.k === cat)!;
  const total = things.length;

  if (loading) return <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[120px]" />)}</div>;
  if (error && !things.length) return <Empty icon="compass" title={tr("The guide didn't answer", "Le guide n'a pas répondu")} body={tr("Try again in a minute.", "Réessayez dans une minute.")} />;

  return (
    <div>
      {/* category tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {CATS.map((c) => {
          const items = byCat.get(c.k) ?? [];
          const cover = items.find((x) => x.image);
          const on = c.k === cat;
          return (
            <button
              key={c.k}
              onClick={() => { setCat(c.k); setMore(false); setTier("all"); setCuisine(null); setQ(""); }}
              disabled={!items.length}
              aria-pressed={on}
              className={cx(
                "group relative h-[104px] overflow-hidden rounded-[16px] p-3 text-left text-white transition-all duration-300 disabled:opacity-35 md:h-[124px]",
                c.tone,
                on ? "ring-[3px] ring-clay-400 ring-offset-2 ring-offset-ivory" : "hover:-translate-y-0.5",
              )}
            >
              {cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={commonsThumb(cover.image!, 500)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70 transition-transform duration-500 group-hover:scale-105" loading="lazy" />
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <span className="relative flex h-full flex-col justify-between">
                <Icon name={c.icon} size={18} className="opacity-90" />
                <span>
                  <span className="display block text-[17px] leading-tight md:text-[19px]">{lang === "fr" ? c.fr : c.en}</span>
                  <span className="num text-[12px] opacity-80">{items.length}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* tools */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[180px] flex-1 md:max-w-[280px]">
          <Icon name="search" size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <input className="field !py-2 !pl-9 text-[14px]" placeholder={tr(`Search ${C.en.toLowerCase()}`, `Chercher : ${C.fr.toLowerCase()}`)} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {cat === "restaurants" && (["budget", "mid", "splurge"] as const).map((x) => (
          <button key={x} className="chip" aria-pressed={tier === x} onClick={() => setTier(tier === x ? "all" : x)}>{x === "budget" ? "€" : x === "mid" ? "€€" : "€€€"}</button>
        ))}
        {cat === "restaurants" && cuisines.map((c) => (
          <button key={c} className="chip capitalize" aria-pressed={cuisine === c} onClick={() => setCuisine(cuisine === c ? null : c)}>{c}</button>
        ))}
        <button className="chip" aria-pressed={onlyPhotos} onClick={() => setOnlyPhotos(!onlyPhotos)}><Icon name="camera" size={14} /> {tr("With photos", "Avec photos")}</button>
        <button className="btn btn-primary btn-sm ml-auto" onClick={() => setSwipe(true)}>
          <Icon name="heart" size={15} /> {tr("Swipe together", "Swiper à deux")}
        </button>
      </div>

      {/* list and map */}
      <div className="mt-4 grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div>
          {shown.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
              {shown.map((t) => (
                <ThingCard key={t.key} t={t} d={d} want={want} onOpen={() => setOpen(t)} onHover={setHover} />
              ))}
            </div>
          ) : (
            <Empty icon="search" title={tr("Nothing matches", "Rien ne correspond")} />
          )}
          {list.length > 12 && (
            <button className="btn btn-secondary mt-4 w-full" onClick={() => setMore(!more)}>
              {more ? tr("Show fewer", "Moins") : tr(`Show all ${list.length}`, `Voir les ${list.length}`)}
            </button>
          )}
        </div>
        {points.length > 0 && (
          <div className="xl:sticky xl:top-32 xl:self-start">
            <MapView points={points} selected={hover} onSelect={(id) => setOpen(list.find((x) => x.key === id) ?? null)} className="h-[300px] xl:h-[560px]" />
            <p className="mt-2 text-[12px] text-ink-3">{tr(`${points.length} on the map · tap a pin for details`, `${points.length} sur la carte · touchez un point`)}</p>
          </div>
        )}
      </div>

      <SourceLine
        className="mt-5"
        ids={["wikivoyage", "osm", "editorial"]}
        note={tr(`${total} places around ${pages.map((p) => p.page).join(", ") || dname(d, "en")}; photos and fame from Wikidata`, `${total} lieux autour de ${pages.map((p) => p.page).join(", ") || dname(d, "fr")} ; photos et notoriété via Wikidata`)}
      />

      <ThingSheet t={open} d={d} want={want} onClose={() => setOpen(null)} />
      {swipe && <SwipeDeck d={d} things={things.filter((t) => t.image && ["sights", "nature", "activities"].includes(t.cat)).slice(0, 24)} want={want} onClose={() => setSwipe(false)} />}
    </div>
  );
}

/* ================================================================== card */

function ThingCard({ t, d, want, onOpen, onHover }: { t: Thing; d: Destination; want: ReturnType<typeof useWant>; onOpen: () => void; onHover: (k: string | null) => void }) {
  const { tr, lang } = useT();
  const st = want.state(t);
  const fame = fameWord(t.fame, tr);
  const C = CATS.find((c) => c.k === t.cat)!;
  const sub = [t.kindLabel, t.cuisine, t.tier ? (t.tier === "budget" ? "€" : t.tier === "mid" ? "€€" : "€€€") : null, t.outdoor ? tr("terrace", "terrasse") : null].filter(Boolean).join(" · ");
  return (
    <div
      onMouseEnter={() => onHover(t.key)}
      onMouseLeave={() => onHover(null)}
      className="group relative flex flex-col overflow-hidden rounded-[16px] border border-line bg-white transition-shadow hover:shadow-[var(--shadow-2)]"
    >
      <button onClick={onOpen} className="text-left">
        {t.image ? (
          <span className="relative block aspect-[4/3] overflow-hidden bg-linen">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={commonsThumb(t.image, 500)} alt={t.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
            {fame && <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-ink">{fame}</span>}
          </span>
        ) : (
          <span className={cx("relative flex h-[92px] items-end p-3 text-white", C.tone)}>
            <Icon name={C.icon} size={40} className="absolute top-3 right-3 opacity-25" />
            <span className="text-[11.5px] font-semibold tracking-wide uppercase opacity-80">{sub || (t.src === "editorial" ? tr("Our pick", "Notre sélection") : (lang === "fr" ? C.fr : C.en))}</span>
          </span>
        )}
        <span className="block p-3 pb-1">
          <span className="block text-[15px] leading-snug font-semibold">{t.name}</span>
          {t.image && sub && <span className="mt-0.5 block truncate text-[12px] text-ink-3 capitalize">{sub}</span>}
          {t.desc && <span className="mt-1 line-clamp-2 block text-[12.5px] leading-snug text-ink-2">{t.desc}</span>}
          {(t.hours || t.price) && <span className="mt-1 block truncate text-[11.5px] text-ink-3">{[t.price, t.hours].filter(Boolean).join(" · ")}</span>}
        </span>
      </button>
      <div className="mt-auto flex items-center gap-2 px-3 pt-1 pb-3">
        <button
          onClick={() => want.toggle(t)}
          className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors", st.mine ? "bg-clay-500 text-white" : "bg-linen text-ink-2 hover:bg-sand")}
          aria-pressed={st.mine}
        >
          <Icon name="heart" size={13} /> {st.both ? tr("You both want it", "Vous le voulez tous les deux") : st.mine ? tr("I want it", "J'en ai envie") : st.theirs ? tr("Your other half wants it", "Votre moitié en a envie") : tr("Want", "Envie")}
        </button>
        <a href={experienceLinks(t.name, d).maps} target="_blank" rel="noreferrer" className="ml-auto text-[12px] font-medium text-ink-3 hover:text-ink">Maps ↗</a>
      </div>
    </div>
  );
}

/* ================================================================== detail sheet */

function ThingSheet({ t, d, want, onClose }: { t: Thing | null; d: Destination; want: ReturnType<typeof useWant>; onClose: () => void }) {
  const { tr } = useT();
  const { s, update } = useStore();
  const { nights } = useTripDates();
  const [day, setDay] = useState(1);
  const [slot, setSlot] = useState<"am" | "pm" | "eve">("am");
  const [done, setDone] = useState(false);
  useEffect(() => { setDone(false); if (t) setSlot(["restaurants", "bars"].includes(t.cat) ? "eve" : "am"); }, [t]);
  if (!t) return <Modal open={false} onClose={onClose}>{null}</Modal>;
  const st = want.state(t);
  const L = experienceLinks(t.name, d);
  const tag = t.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  const saved = s.itin?.[d.id];
  const n = saved?.nights ?? nights;
  const addToDay = () => {
    update((p) => {
      const cur = p.itin?.[d.id] ?? { nights: n, days: [], updatedAt: "" };
      const days = Array.from({ length: cur.nights + 1 }, (_, i) => cur.days[i] ?? {});
      days[day] = { ...days[day], [slot]: t.name };
      return { ...p, itin: { ...(p.itin ?? {}), [d.id]: { nights: cur.nights, days, updatedAt: new Date().toISOString() } } };
    }, { en: `added “${t.name}” to day ${day}`, fr: `a ajouté « ${t.name} » au jour ${day}` });
    setDone(true);
  };
  const links: { label: string; url: string }[] = [
    { label: "Google Maps", url: t.lat != null ? `https://www.google.com/maps/search/?api=1&query=${t.lat},${t.lon}` : L.maps },
    { label: "Tripadvisor", url: L.tripadvisor },
    ...(["sights", "nature", "activities"].includes(t.cat) ? [{ label: "GetYourGuide", url: L.getyourguide }] : []),
    { label: "TikTok", url: L.tiktok },
    { label: "Instagram", url: `https://www.instagram.com/explore/tags/${tag}/` },
    { label: "YouTube", url: L.youtube },
    ...(t.wiki ? [{ label: "Wikipedia", url: t.wiki }] : []),
    ...(t.website ? [{ label: tr("Website", "Site"), url: t.website }] : []),
  ];
  return (
    <Modal open={!!t} onClose={onClose} size="lg" bare>
      <div className="overflow-hidden rounded-[20px] bg-white">
        {t.image ? (
          <div className="relative aspect-[16/9] bg-linen">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={commonsThumb(t.image, 960)} alt={t.name} className="h-full w-full object-cover" />
            <button onClick={onClose} className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white/90" aria-label={tr("Close", "Fermer")}><Icon name="close" size={18} /></button>
          </div>
        ) : (
          <div className={cx("relative flex h-[120px] items-end p-5 text-white", CATS.find((c) => c.k === t.cat)!.tone)}>
            <button onClick={onClose} className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white/20" aria-label={tr("Close", "Fermer")}><Icon name="close" size={18} /></button>
          </div>
        )}
        <div className="max-h-[60vh] overflow-y-auto p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="display text-[28px] leading-tight">{t.name}</h3>
              <p className="mt-1 text-[13px] text-ink-3 capitalize">{[t.kindLabel, t.cuisine, fameWord(t.fame, tr)].filter(Boolean).join(" · ")}</p>
            </div>
            <button onClick={() => want.toggle(t)} className={cx("btn btn-sm", st.mine ? "bg-clay-500 text-white" : "btn-secondary")}>
              <Icon name="heart" size={15} /> {st.both ? tr("You both want it", "Vous deux") : st.mine ? tr("I want it", "J'en ai envie") : tr("I want this", "J'en ai envie")}
            </button>
          </div>
          {t.fame != null && t.fame > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <span className="h-1.5 w-40 overflow-hidden rounded-full bg-sand"><span className="block h-full rounded-full bg-clay-500" style={{ width: `${Math.min(100, (t.fame / 50) * 100)}%` }} /></span>
              <span className="text-[11.5px] text-ink-3">{tr(`covered by ${t.fame} Wikipedias and guides`, `présent dans ${t.fame} Wikipédias et guides`)}</span>
            </div>
          )}
          {t.desc && <p className="mt-4 text-[14.5px] leading-relaxed text-ink-2">{t.desc}</p>}
          <dl className="mt-4 grid gap-3 text-[13px] sm:grid-cols-2">
            {t.price && <Fact icon="euro" k={tr("Price", "Prix")} v={t.price} />}
            {t.hours && <Fact icon="clock" k={tr("Hours", "Horaires")} v={t.hours} />}
            {t.address && <Fact icon="pin" k={tr("Address", "Adresse")} v={t.address} />}
            {t.phone && <Fact icon="info" k={tr("Phone", "Téléphone")} v={t.phone} />}
            {t.veggie && <Fact icon="check" k={tr("Diet", "Régime")} v={tr("Vegetarian options", "Options végétariennes")} />}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            {links.map((l) => (
              <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="chip">{l.label} <Icon name="external" size={12} className="opacity-50" /></a>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2 rounded-[14px] bg-linen/70 p-3">
            <span className="text-[13px] font-semibold">{tr("Put it in our days", "Le mettre dans nos journées")}</span>
            <select className="field !w-auto !py-1.5 text-[13px]" value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label={tr("Day", "Jour")}>
              {Array.from({ length: n }, (_, i) => i + 1).map((x) => <option key={x} value={x}>{tr(`Day ${x}`, `Jour ${x}`)}</option>)}
            </select>
            <select className="field !w-auto !py-1.5 text-[13px]" value={slot} onChange={(e) => setSlot(e.target.value as "am")} aria-label={tr("When", "Quand")}>
              <option value="am">{tr("Morning", "Matin")}</option>
              <option value="pm">{tr("Afternoon", "Après-midi")}</option>
              <option value="eve">{tr("Evening", "Soir")}</option>
            </select>
            <button className="btn btn-primary btn-sm" onClick={addToDay} disabled={done}>
              <Icon name={done ? "check" : "plus"} size={14} /> {done ? tr("Added", "Ajouté") : tr("Add", "Ajouter")}
            </button>
            {done && <a href="#days" onClick={onClose} className="text-[12.5px] font-semibold text-clay-600 underline">{tr("See your days", "Voir vos journées")}</a>}
          </div>
          <p className="mt-4 text-[11px] text-ink-3">{t.src === "guide" ? "Wikivoyage (CC BY-SA)" : t.src === "wikidata" ? "Wikidata · Wikimedia Commons" : t.src === "osm" ? "© OpenStreetMap contributors" : "Honeymoon HQ"}</p>
        </div>
      </div>
    </Modal>
  );
}

function Fact({ icon, k, v }: { icon: IconName; k: string; v: string }) {
  return (
    <div className="flex gap-2.5">
      <Icon name={icon} size={16} className="mt-0.5 shrink-0 text-sage-600" />
      <div className="min-w-0"><dt className="text-[11.5px] text-ink-3">{k}</dt><dd className="break-words">{v}</dd></div>
    </div>
  );
}

/* ================================================================== swipe together */

/** Tinder-style: each of you swipes the best sights; where you both swipe right, it's a match. */
function SwipeDeck({ d, things, want, onClose }: { d: Destination; things: Thing[]; want: ReturnType<typeof useWant>; onClose: () => void }) {
  const { tr } = useT();
  const { me, partner } = useStore();
  const [i, setI] = useState(0);
  const [dx, setDx] = useState(0);
  const [gone, setGone] = useState<0 | 1 | -1>(0);
  const [match, setMatch] = useState<Thing | null>(null);
  const start = useRef<number | null>(null);
  const cur = things[i];
  const decide = (dir: 1 | -1) => {
    if (!cur) return;
    setGone(dir);
    if (dir === 1) {
      const st = want.state(cur);
      if (!st.mine) want.toggle(cur);
      if (st.theirs) setMatch(cur);
    }
    setTimeout(() => { setI((x) => x + 1); setDx(0); setGone(0); }, 260);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "ArrowRight") decide(1); if (e.key === "ArrowLeft") decide(-1); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  const liked = things.filter((t) => want.state(t).mine);
  const both = things.filter((t) => want.state(t).both);
  return (
    <Modal open onClose={onClose} size="md" bare>
      <div className="overflow-hidden rounded-[22px] bg-ink p-4 text-ivory md:p-5">
        <div className="flex items-center justify-between">
          <p className="text-[13px] text-ivory/70">{me ? tr(`${me.name} is swiping`, `${me.name} swipe`) : ""} · {Math.min(i + 1, things.length)}/{things.length}</p>
          <button onClick={onClose} className="grid size-8 place-items-center rounded-full bg-white/10" aria-label={tr("Close", "Fermer")}><Icon name="close" size={16} /></button>
        </div>
        <div className="relative mt-3 h-[420px] select-none">
          {cur ? (
            <>
              {things[i + 1] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={commonsThumb(things[i + 1].image!, 500)} alt="" className="absolute inset-0 h-full w-full scale-95 rounded-[18px] object-cover opacity-40" />
              )}
              <div
                className="absolute inset-0 touch-none overflow-hidden rounded-[18px] bg-black shadow-xl"
                style={{ transform: `translateX(${gone ? gone * 520 : dx}px) rotate(${(gone ? gone * 520 : dx) / 18}deg)`, transition: start.current == null ? "transform 260ms var(--ease-out)" : "none" }}
                onPointerDown={(e) => { start.current = e.clientX; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
                onPointerMove={(e) => { if (start.current != null) setDx(e.clientX - start.current); }}
                onPointerUp={() => { const v = dx; start.current = null; if (v > 90) decide(1); else if (v < -90) decide(-1); else setDx(0); }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={commonsThumb(cur.image!, 960)} alt={cur.name} className="pointer-events-none h-full w-full object-cover" draggable={false} />
                <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                <span className="absolute top-4 left-4 rounded-lg border-2 border-sage-300 px-2 py-0.5 text-[18px] font-bold text-sage-200" style={{ opacity: Math.max(0, dx / 90) }}>{tr("YES", "OUI")}</span>
                <span className="absolute top-4 right-4 rounded-lg border-2 border-clay-300 px-2 py-0.5 text-[18px] font-bold text-clay-200" style={{ opacity: Math.max(0, -dx / 90) }}>{tr("NOPE", "BOF")}</span>
                <div className="absolute right-0 bottom-0 left-0 p-5">
                  <p className="display text-[28px] leading-tight">{cur.name}</p>
                  {cur.desc && <p className="mt-1 line-clamp-2 text-[13px] text-white/85">{cur.desc}</p>}
                  {want.state(cur).theirs && <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-clay-500 px-2 py-0.5 text-[11.5px] font-semibold"><Icon name="heart" size={12} /> {partner ? tr(`${partner.name} wants it`, `${partner.name} en a envie`) : ""}</p>}
                </div>
              </div>
            </>
          ) : (
            <div className="grid h-full place-items-center text-center">
              <div>
                <p className="display text-[30px]">{tr("All done", "C'est fini")}</p>
                <p className="mt-2 text-[14px] text-ivory/70">{tr(`You want ${liked.length}. ${both.length} matches with ${partner?.name ?? "your other half"}.`, `Vous en voulez ${liked.length}. ${both.length} en commun avec ${partner?.name ?? "votre moitié"}.`)}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">{both.map((t) => <span key={t.key} className="rounded-full bg-clay-500 px-2.5 py-1 text-[12px] font-semibold">{t.name}</span>)}</div>
                <p className="mt-4 text-[12.5px] text-ivory/60">{tr("Hand the phone over: your other half swipes on their side.", "Passez le téléphone : votre moitié swipe de son côté.")}</p>
              </div>
            </div>
          )}
          {match && (
            <button onClick={() => setMatch(null)} className="absolute inset-0 z-10 grid place-items-center rounded-[18px] bg-clay-600/95 text-center" style={{ animation: "fade 200ms both" }}>
              <span>
                <Icon name="heart" size={44} className="mx-auto" />
                <span className="display mt-2 block text-[38px]">{tr("It's a match", "C'est un match")}</span>
                <span className="mt-1 block text-[15px]">{match.name}</span>
                <span className="mt-4 block text-[12px] opacity-80">{tr("Tap to keep swiping", "Touchez pour continuer")}</span>
              </span>
            </button>
          )}
        </div>
        {cur && (
          <div className="mt-4 flex items-center justify-center gap-5">
            <button onClick={() => decide(-1)} className="grid size-14 place-items-center rounded-full bg-white/10 text-ivory transition-transform hover:scale-105" aria-label={tr("Not for us", "Pas pour nous")}><Icon name="x" size={24} /></button>
            <button onClick={() => decide(1)} className="grid size-16 place-items-center rounded-full bg-clay-500 text-white shadow-lg transition-transform hover:scale-105" aria-label={tr("I want it", "J'en ai envie")}><Icon name="heart" size={26} /></button>
          </div>
        )}
      </div>
    </Modal>
  );
}
