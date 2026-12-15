"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Destination, Vibe } from "@/data/types";
import { VIBES, VIBE_FR, VIBE_LABELS } from "@/data/types";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { useFetch } from "@/lib/useFetch";
import { experienceLinks, voicesFor, type Voice } from "@/lib/links";
import type { Listing } from "@/lib/wikivoyage";
import { commonsThumb } from "./decide";
import { ideasFor } from "@/data/ideas";
import { usePlanner } from "@/app/board/usePlanner";
import { HONEYMOON_BOARD_ID, liveLists } from "@/lib/boards";
import { Icon, type IconName } from "@/components/Icon";
import { Modal, Photo, Range, Skeleton, Tip, cx } from "@/components/ui";

export type Pic = { src: string; thumb: string; credit: string; link: string; alt: string };

/* ------------------------------------------------------------------ */
/*  Sticky section navigation with scroll spy                          */
/* ------------------------------------------------------------------ */
export function SectionNav({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(vis.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  useEffect(() => {
    bar.current?.querySelector(`[data-id="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);
  return (
    <nav className="sticky top-16 z-20 -mx-4 bg-ivory/90 px-4 py-2 backdrop-blur-xl md:mx-0 md:px-0" aria-label="Sections">
      <div ref={bar} className="scroll-x flex gap-1.5">
        {items.map((i) => (
          <a
            key={i.id}
            data-id={i.id}
            href={`#${i.id}`}
            className={cx("shrink-0 rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition-colors", active === i.id ? "bg-ink text-ivory" : "text-ink-2 hover:bg-sand/70")}
          >
            {i.label}
          </a>
        ))}
      </div>
    </nav>
  );
}

export function Block({ id, title, kicker, children, className, action }: { id: string; title: string; kicker?: string; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  return (
    <section id={id} className={cx("scroll-mt-32 pt-12", className)}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          {kicker && <p className="mb-1 text-[13px] font-semibold text-clay-600">{kicker}</p>}
          <h2 className="display text-[28px] leading-tight md:text-[34px]">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero mosaic with lightbox                                          */
/* ------------------------------------------------------------------ */
export function HeroMosaic({ gallery, hero, title, children }: { gallery: Pic[]; hero: { src: string; credit: string; link: string } | null; title: string; children: React.ReactNode }) {
  const { tr } = useT();
  const [open, setOpen] = useState<number | null>(null);
  const side = gallery.slice(1, 3);
  return (
    <>
      <div className={cx("relative -mx-4 grid gap-2 md:mx-0 md:h-[540px]", side.length === 2 && "md:grid-cols-[2fr_1fr] md:grid-rows-2")}>
        <div className={cx("relative overflow-hidden md:row-span-2", side.length === 2 ? "md:rounded-l-[var(--radius-xl)]" : "md:rounded-[var(--radius-xl)]")}>
          <Photo src={hero?.src ?? null} alt={title} credit={hero?.credit} creditLink={hero?.link} className="h-[52svh] min-h-[340px] w-full md:h-full" priority />
          <div className="pointer-events-none absolute inset-0 scrim-b" />
          <div className="absolute right-0 bottom-0 left-0 p-5 text-white md:p-9">{children}</div>
        </div>
        {side.length === 2 && side.map((g, i) => (
          <button key={g.src} onClick={() => setOpen(i + 1)} className={cx("group relative hidden overflow-hidden md:block", i === 0 ? "rounded-tr-[var(--radius-xl)]" : "rounded-br-[var(--radius-xl)]")} aria-label={g.alt}>
            <Photo src={g.src.replace(/\/(1280|1920)px-/, "/960px-")} alt={g.alt} className="h-full w-full transition-transform duration-700 group-hover:scale-105" />
            {i === 1 && gallery.length > 3 && (
              <span className="absolute right-3 bottom-3 rounded-full bg-ink/75 px-3 py-1.5 text-[13px] font-semibold text-ivory backdrop-blur">
                <Icon name="camera" size={14} className="mr-1.5 inline" />
                {tr(`All ${gallery.length} photos`, `Les ${gallery.length} photos`)}
              </span>
            )}
          </button>
        ))}
      </div>
      <Lightbox gallery={gallery} open={open} setOpen={setOpen} />
    </>
  );
}

export function Lightbox({ gallery, open, setOpen }: { gallery: Pic[]; open: number | null; setOpen: (n: number | null) => void }) {
  const { tr } = useT();
  useEffect(() => {
    if (open == null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setOpen((open + 1) % gallery.length);
      if (e.key === "ArrowLeft") setOpen((open - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, gallery.length, setOpen]);
  return (
    <Modal open={open != null} onClose={() => setOpen(null)} size="lg" bare>
      {open != null && gallery[open] && (
        <figure className="overflow-hidden rounded-[var(--radius-xl)] bg-ink">
          <Photo key={gallery[open].src} src={gallery[open].src} alt={gallery[open].alt} credit={gallery[open].credit} creditLink={gallery[open].link} className="aspect-[3/2] w-full" />
          <figcaption className="flex items-center gap-3 p-4 text-[13px] text-ivory/80">
            <button className="icon-btn text-ivory" onClick={() => setOpen((open - 1 + gallery.length) % gallery.length)} aria-label={tr("Previous", "Précédente")}><span className="text-[22px] leading-none">‹</span></button>
            <span className="min-w-0 flex-1">{gallery[open].alt}</span>
            <span className="num">{open + 1}/{gallery.length}</span>
            <button className="icon-btn text-ivory" onClick={() => setOpen((open + 1) % gallery.length)} aria-label={tr("Next", "Suivante")}><span className="text-[22px] leading-none">›</span></button>
          </figcaption>
        </figure>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Mood radar: what the place is made of                              */
/* ------------------------------------------------------------------ */
export function MoodRadar({ d }: { d: Destination }) {
  const { lang } = useT();
  const [hover, setHover] = useState<Vibe | null>(null);
  const R = 120, C = 150;
  const pt = (i: number, r: number) => {
    const a = (Math.PI * 2 * i) / VIBES.length - Math.PI / 2;
    return [C + Math.cos(a) * r, C + Math.sin(a) * r];
  };
  const poly = VIBES.map((v, i) => pt(i, ((d.vibes[v] ?? 0) / 5) * R).join(",")).join(" ");
  const label = (v: Vibe) => (lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]);
  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      <svg viewBox="0 0 300 300" className="w-full" role="img" aria-label="Mood">
        {[1, 2, 3, 4, 5].map((n) => (
          <polygon key={n} points={VIBES.map((_, i) => pt(i, (n / 5) * R).join(",")).join(" ")} fill="none" stroke="var(--color-sand)" strokeWidth={1} />
        ))}
        {VIBES.map((v, i) => {
          const [x, y] = pt(i, R);
          return <line key={v} x1={C} y1={C} x2={x} y2={y} stroke="var(--color-sand)" strokeWidth={1} />;
        })}
        <polygon points={poly} fill="var(--color-sage-500)" fillOpacity={0.28} stroke="var(--color-sage-600)" strokeWidth={2} style={{ transformOrigin: "150px 150px", animation: "pop 700ms var(--ease-out) both" }} />
        {VIBES.map((v, i) => {
          const val = d.vibes[v] ?? 0;
          const [x, y] = pt(i, (val / 5) * R);
          const [lx, ly] = pt(i, R + 18);
          return (
            <g key={v} onMouseEnter={() => setHover(v)} onMouseLeave={() => setHover(null)} className="cursor-default">
              {val > 0 && <circle cx={x} cy={y} r={hover === v ? 6 : 4} fill={val >= 4 ? "var(--color-clay-500)" : "var(--color-sage-600)"} />}
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" className={cx("text-[9.5px] font-semibold", val ? "fill-ink-2" : "fill-ink-3/50")}>
                {label(v).split(" ")[0]}
              </text>
              <circle cx={lx} cy={ly} r={16} fill="transparent" />
            </g>
          );
        })}
      </svg>
      {hover && (
        <p className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink px-3 py-1 text-[12.5px] font-semibold whitespace-nowrap text-ivory">
          {label(hover)} · {d.vibes[hover] ?? 0}/5
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Experiences: what to do, with booking, reviews and video links     */
/* ------------------------------------------------------------------ */
type ExpKind = "must" | "together" | "taste" | "guide";
interface Exp { title: string; kind: ExpKind; text?: string; url?: string; image?: string }

const EXP_ICON: Record<ExpKind, IconName> = { must: "star", together: "ticket", taste: "fork", guide: "book" };

function useAddToPlanner() {
  const { s, toast } = useStore();
  const { tr } = useT();
  const { addCard } = usePlanner();
  const b = s.boards.find((x) => x.id === HONEYMOON_BOARD_ID && !x.deleted);
  const has = (title: string) => !!b?.cards.some((c) => c.title === title && !c.deleted);
  const add = (title: string, extra: { destId: string; link?: string }, quiet?: boolean) => {
    if (!b) return;
    const lists = liveLists(b);
    addCard(b.id, lists[Math.min(1, lists.length - 1)].id, title, extra);
    if (!quiet) toast({ text: tr(`“${title}” is on the Planner`, `« ${title} » est dans le planner`), tone: "success" });
  };
  return { ready: !!b, has, add };
}

export function Experiences({ d, gallery }: { d: Destination; gallery: Pic[] }) {
  const { tr, lang } = useT();
  const plan = useAddToPlanner();
  const guide = useFetch<{ listings: Listing[] }>(`/api/guide?pages=${encodeURIComponent(d.guidePages.join(","))}`);
  const [kind, setKind] = useState<ExpKind | "all">("all");
  const all: Exp[] = useMemo(() => {
    const listings = guide.data?.listings ?? [];
    // hand-written picks first; places without them borrow the guide's own "see" list and ideas by vibe
    const must = d.highlights?.length
      ? d.highlights.map((t) => ({ title: t, kind: "must" as const }))
      : listings.filter((l) => l.kind === "see").slice(0, 4).map((l) => ({ title: l.name, kind: "must" as const, text: l.description || undefined, url: l.url, image: l.image }));
    const ideas = ideasFor(d, lang);
    const together: Exp[] = d.activities?.length
      ? d.activities.map((t) => ({ title: t, kind: "together" as const }))
      : [
          ...listings.filter((l) => l.kind === "do").slice(0, 5).map((l) => ({ title: l.name, kind: "together" as const, text: l.description || undefined, url: l.url, image: l.image })),
          ...ideas.filter((i) => !i.food).map((i) => ({ title: i.title, kind: "together" as const })),
        ].slice(0, 8);
    const taste = d.foods?.length ? d.foods.map((t) => ({ title: t, kind: "taste" as const })) : ideas.filter((i) => i.food).map((i) => ({ title: i.title, kind: "taste" as const }));
    const out: Exp[] = [...must, ...together, ...taste];
    const used = new Set(out.map((e) => e.title));
    const fromGuide = listings.filter((l) => (l.kind === "do" || l.kind === "see") && (l.description || l.kind === "do") && !used.has(l.name)).slice(0, 9);
    // listings with a photo first: they read at a glance
    fromGuide.sort((a, b) => (a.image ? 0 : 1) - (b.image ? 0 : 1)).forEach((l) => out.push({ title: l.name, kind: "guide", text: l.description || undefined, url: l.url, image: l.image }));
    // hand-written picks borrow the photo of the guide listing with the same name
    const pic = new Map(listings.filter((l) => l.image).map((l) => [l.name.toLowerCase(), l.image!]));
    out.forEach((e) => { if (!e.image) e.image = pic.get(e.title.toLowerCase()); });
    return out;
  }, [d, guide.data, lang]);
  const list = kind === "all" ? all : all.filter((e) => e.kind === kind);
  const labels: Record<ExpKind, string> = { must: tr("Don't miss", "Incontournables"), together: tr("Together", "À deux"), taste: tr("Taste", "À goûter"), guide: tr("From the guide", "Du guide") };
  const feature = list[0];

  return (
    <div>
      <div className="scroll-x mb-5 flex gap-2">
        {(["all", "must", "together", "taste", "guide"] as const).map((k) => {
          const n = k === "all" ? all.length : all.filter((e) => e.kind === k).length;
          return (
            <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)} disabled={!n && !(k === "guide" && guide.loading)}>
              {k !== "all" && <Icon name={EXP_ICON[k]} size={15} />}
              {k === "all" ? tr("Everything", "Tout") : labels[k]}
              <span className="num opacity-60">{k === "guide" && guide.loading ? "…" : n}</span>
            </button>
          );
        })}
      </div>

      {feature && (
        <div className="mb-4 grid overflow-hidden rounded-[var(--radius-lg)] bg-ink text-ivory md:grid-cols-[1.2fr_1fr]">
          <Photo src={feature.image ? commonsThumb(feature.image, 960) : gallery[1]?.src.replace(/\/(1280|1920)px-/, "/960px-") ?? gallery[0]?.src ?? null} alt={feature.title} className="h-56 w-full md:h-full md:min-h-[260px]" />
          <div className="flex flex-col justify-between gap-5 p-6 md:p-8">
            <div>
              <p className="text-[12.5px] font-semibold tracking-wide text-clay-300 uppercase">{labels[feature.kind]}</p>
              <p className="display mt-2 text-[30px] leading-tight">{feature.title}</p>
              {feature.text && <p className="mt-2 line-clamp-4 text-[14px] text-ivory/75">{feature.text}</p>}
            </div>
            <ExpLinks e={feature} d={d} dark plan={plan} />
          </div>
        </div>
      )}

      <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {list.slice(1).map((e, i) =>
          e.kind === "taste" ? (
            <div key={e.title + i} className="mb-4 break-inside-avoid rounded-[var(--radius-md)] border border-dashed border-clay-300 bg-clay-50/60 p-4">
              <p className="flex items-center gap-2 text-[12px] font-semibold text-clay-700 uppercase"><Icon name="fork" size={14} /> {labels.taste}</p>
              <p className="display mt-1 text-[20px] leading-snug">{e.title}</p>
              <ExpLinks e={e} d={d} plan={plan} compact />
            </div>
          ) : e.kind === "guide" ? (
            <div key={e.title + i} className={cx("mb-4 break-inside-avoid bg-white shadow-[var(--shadow-1)]", e.image ? "overflow-hidden rounded-[var(--radius-md)]" : "border-l-4 border-sage-400 p-4")}>
              {e.image && <Photo src={commonsThumb(e.image)} alt={e.title} className="h-40 w-full" />}
              <div className={e.image ? "p-4" : undefined}>
              <p className="font-semibold">{e.title}</p>
              {e.text && <p className="mt-1 line-clamp-3 text-[13.5px] text-ink-2">{e.text}</p>}
              <ExpLinks e={e} d={d} plan={plan} compact />
              </div>
            </div>
          ) : (
            <div key={e.title + i} className="card mb-4 break-inside-avoid overflow-hidden">
              {e.image && <Photo src={commonsThumb(e.image)} alt={e.title} className="h-40 w-full" />}
              <div className="p-4">
              <div className="flex items-start gap-3">
                <span className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-full", e.kind === "must" ? "bg-clay-100 text-clay-700" : "bg-sage-100 text-sage-700")}>
                  <Icon name={EXP_ICON[e.kind]} size={17} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink-3">{labels[e.kind]}</p>
                  <p className="text-[16px] leading-snug font-semibold">{e.title}</p>
                </div>
              </div>
              <ExpLinks e={e} d={d} plan={plan} compact />
              </div>
            </div>
          ),
        )}
        {guide.loading && kind !== "must" && kind !== "together" && kind !== "taste" && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="mb-4 h-28 break-inside-avoid" />)}
      </div>
      <p className="mt-2 text-[11.5px] text-ink-3">Wikivoyage · Wikimedia Commons</p>
    </div>
  );
}

function ExpLinks({ e, d, dark, compact, plan }: { e: Exp; d: Destination; dark?: boolean; compact?: boolean; plan: ReturnType<typeof useAddToPlanner> }) {
  const { tr } = useT();
  const L = experienceLinks(e.kind === "taste" ? `${e.title} restaurant` : e.title, d);
  const on = plan.has(e.title);
  const pills: { label: string; url: string }[] =
    e.kind === "taste"
      ? [{ label: "Tripadvisor", url: L.tripadvisor }, { label: "Maps", url: L.maps }, { label: "TikTok", url: L.tiktok }]
      : [
          { label: "GetYourGuide", url: L.getyourguide },
          { label: "Viator", url: L.viator },
          { label: "Tripadvisor", url: L.tripadvisor },
          ...(compact ? [] : [{ label: "Google Maps", url: L.maps }, { label: "YouTube", url: L.youtube }]),
          { label: "TikTok", url: L.tiktok },
          ...(e.url ? [{ label: tr("Website", "Site"), url: e.url }] : []),
        ];
  return (
    <div className={cx("flex flex-wrap items-center gap-1.5", compact ? "mt-3" : "")}>
      {pills.map((p) => (
        <a
          key={p.label}
          href={p.url}
          target="_blank"
          rel="noreferrer"
          className={cx("rounded-full px-2.5 py-1 text-[12px] font-semibold transition-colors", dark ? "bg-white/12 text-ivory hover:bg-white/25" : "bg-linen text-ink-2 hover:bg-sand")}
        >
          {p.label}
        </a>
      ))}
      {plan.ready && (
        <Tip text={on ? tr("On the Planner", "Dans le planner") : tr("Add to the Planner", "Ajouter au planner")}>
          <button
            onClick={() => !on && plan.add(e.title, { destId: d.id, link: e.url })}
            className={cx("ml-auto grid h-7 w-7 place-items-center rounded-full transition-colors", on ? "bg-sage-600 text-white" : dark ? "bg-clay-500 text-white" : "bg-ink text-ivory")}
            aria-label={tr("Add to the Planner", "Ajouter au planner")}
          >
            <Icon name={on ? "check" : "plus"} size={14} />
          </button>
        </Tip>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Itinerary sketch: drag the nights, see the days                    */
/* ------------------------------------------------------------------ */
export function Itinerary({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const plan = useAddToPlanner();
  const [nights, setNights] = useState(Math.min(Math.max(s.trip.nights, d.idealNights[0]), Math.max(d.idealNights[1], 4)));
  const guide = useFetch<{ listings: Listing[] }>(`/api/guide?pages=${encodeURIComponent(d.guidePages.join(","))}`);
  const days = useMemo(() => {
    const listings = guide.data?.listings ?? [];
    const ideas = ideasFor(d, lang, 12);
    const must = d.highlights?.length ? [...d.highlights] : listings.filter((l) => l.kind === "see").map((l) => l.name).slice(0, 8);
    const act = d.activities?.length ? [...d.activities] : [...listings.filter((l) => l.kind === "do").map((l) => l.name).slice(0, 6), ...ideas.filter((i) => !i.food).map((i) => i.title)];
    const food = d.foods?.length ? [...d.foods] : [...listings.filter((l) => l.kind === "eat").map((l) => l.name).slice(0, 6), ...ideas.filter((i) => i.food).map((i) => i.title)];
    const out: { title: string; am: string; pm: string; eve: string; rest?: boolean }[] = [];
    for (let i = 0; i <= nights; i++) {
      if (i === 0) {
        const f0 = food.shift();
        out.push({ title: tr("Arrive", "Arrivée"), am: tr("Fly from Paris", "Vol depuis Paris"), pm: tr("Check in, unpack, nap", "Check-in, installation, sieste"), eve: f0 ? tr(`First dinner: ${f0}`, `Premier dîner : ${f0}`) : tr("A slow first dinner", "Un premier dîner tranquille") });
      }
      else if (i === nights) out.push({ title: tr("Fly home", "Retour"), am: tr("Last swim or coffee", "Dernière baignade ou dernier café"), pm: tr("Transfer and flight", "Transfert et vol"), eve: tr("Home, married", "À la maison, mariés") });
      else if (i % 3 === 0) out.push({ title: tr("Do nothing day", "Journée farniente"), am: tr("Sleep in", "Grasse matinée"), pm: d.vibes.wellness ? tr("Spa or massage for two", "Spa ou massage à deux") : tr("Beach, pool or a long walk", "Plage, piscine ou longue balade"), eve: food.shift() ?? tr("Dinner with a view", "Dîner avec vue"), rest: true });
      else out.push({ title: must[0] ?? act[0] ?? tr("Explore", "Explorer"), am: must.shift() ?? act.shift() ?? tr("Wander", "Flâner"), pm: act.shift() ?? must.shift() ?? tr("Free afternoon", "Après-midi libre"), eve: food.shift() ?? tr("Sunset drinks", "Apéro au coucher du soleil") });
    }
    return out;
  }, [d, nights, tr, lang, guide.data]);
  const [sent, setSent] = useState(false);
  return (
    <div>
      <div className="mb-5 grid gap-4 md:grid-cols-[320px_1fr] md:items-end">
        <Range value={nights} onChange={setNights} min={Math.max(2, d.idealNights[0] - 2)} max={Math.max(14, d.idealNights[1])} label={tr("Nights there", "Nuits sur place")} format={(n) => tr(`${n} nights`, `${n} nuits`)} />
        <p className="text-[13.5px] text-ink-3">
          {tr(`Guides suggest ${d.idealNights[0]} to ${d.idealNights[1]} nights here. A rest day every third day is built in: honeymoons are not marathons.`, `Les guides conseillent ${d.idealNights[0]} à ${d.idealNights[1]} nuits ici. Une journée de repos tous les trois jours : une lune de miel n'est pas un marathon.`)}
        </p>
      </div>
      <div className="scroll-x -mx-4 flex snap-x gap-3 px-4 pb-2 md:mx-0 md:px-0">
        {days.map((day, i) => (
          <div key={i} className={cx("w-[230px] shrink-0 snap-start rounded-[var(--radius-lg)] p-4", day.rest ? "bg-ochre-50" : i === 0 || i === days.length - 1 ? "bg-ink text-ivory" : "bg-white shadow-[var(--shadow-1)]")}>
            <p className="num text-[12px] font-semibold tracking-wide uppercase opacity-60">{tr(`Day ${i + 1}`, `Jour ${i + 1}`)}</p>
            <p className="display mt-0.5 line-clamp-2 min-h-[2.4em] text-[19px] leading-tight">{day.title}</p>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li className="flex gap-2"><Icon name="sun" size={15} className="mt-0.5 shrink-0 opacity-60" />{day.am}</li>
              <li className="flex gap-2"><Icon name="camera" size={15} className="mt-0.5 shrink-0 opacity-60" />{day.pm}</li>
              <li className="flex gap-2"><Icon name="fork" size={15} className="mt-0.5 shrink-0 opacity-60" />{day.eve}</li>
            </ul>
          </div>
        ))}
      </div>
      {plan.ready && (
        <button
          className="btn btn-secondary mt-4"
          disabled={sent}
          onClick={() => {
            days.forEach((day, i) => plan.add(`${tr(`Day ${i + 1}`, `Jour ${i + 1}`)} · ${day.title}`, { destId: d.id }, true));
            setSent(true);
          }}
        >
          <Icon name={sent ? "check" : "board"} size={16} /> {sent ? tr("Days added to the Planner", "Jours ajoutés au planner") : tr("Send these days to the Planner", "Envoyer ces jours au planner")}
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Voices: reviews, videos, forums and articles                       */
/* ------------------------------------------------------------------ */
const VOICE_STYLE: Record<Voice["kind"], { bg: string; icon: IconName; label: { en: string; fr: string } }> = {
  reviews: { bg: "bg-sage-700 text-white", icon: "star", label: { en: "Reviews", fr: "Avis" } },
  video: { bg: "bg-ink text-ivory", icon: "camera", label: { en: "Video", fr: "Vidéo" } },
  photos: { bg: "bg-clay-500 text-white", icon: "camera", label: { en: "Photos", fr: "Photos" } },
  forum: { bg: "bg-ochre-50 text-[#5d4310]", icon: "users", label: { en: "Forum", fr: "Forum" } },
  guide: { bg: "bg-white text-ink shadow-[var(--shadow-1)]", icon: "book", label: { en: "Guide", fr: "Guide" } },
  magazine: { bg: "bg-linen text-ink", icon: "file", label: { en: "Magazine", fr: "Magazine" } },
};

export function Voices({ d }: { d: Destination }) {
  const { lang, tr } = useT();
  const voices = voicesFor(d, lang);
  return (
    <div>
      <div className="grid auto-rows-[120px] grid-cols-2 gap-3 md:grid-cols-4">
        {voices.map((v, i) => {
          const st = VOICE_STYLE[v.kind];
          const big = i === 0 || i === 2;
          return (
            <a
              key={v.id}
              href={v.url}
              target="_blank"
              rel="noreferrer"
              className={cx("group relative flex flex-col justify-between overflow-hidden rounded-[var(--radius-lg)] p-4 transition-transform duration-300 hover:-translate-y-0.5", st.bg, big && "row-span-2 md:p-6")}
            >
              <span className="flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wide uppercase opacity-70"><Icon name={st.icon} size={13} /> {st.label[lang]}</span>
              <div>
                <p className={cx("display leading-tight", big ? "text-[30px]" : "text-[20px]")}>{v.name}</p>
                <p className={cx("mt-1 opacity-80", big ? "text-[14px]" : "line-clamp-2 text-[12.5px]")}>{v.blurb[lang]}</p>
              </div>
              <Icon name="external" size={15} className="absolute top-4 right-4 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          );
        })}
      </div>
      <p className="mt-3 text-[12.5px] text-ink-3">{tr("Each tile opens that site's own search for this place, so what you see there is current.", "Chaque tuile ouvre la recherche du site pour ce lieu : ce que vous y voyez est à jour.")}</p>
    </div>
  );
}
