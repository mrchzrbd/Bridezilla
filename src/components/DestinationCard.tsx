"use client";

import Link from "next/link";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { fmtMoney, useT, MONTHS } from "@/lib/i18n";
import { estimateTotal, hoursLabel, monthRating, tagline, signals, SIGNAL_LABEL, dname } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { useFetch } from "@/lib/useFetch";
import { creditOf, heroOf, monthClimate, photoUrl } from "@/lib/live";
import type { ScorePart } from "@/lib/logic";
import { ScoreWhy } from "./Trust";
import { HeartButton, Photo, Tip, cx } from "./ui";
import { Icon } from "./Icon";
import { VisaBadge, type CoupleVisa } from "./Visa";

type PhotoData = { src: string | null; credit?: string; creditLink?: string; extract?: string; page?: string; gallery: { src: string; thumb: string; credit: string; link: string; alt: string }[] };

/**
 * The place's photo. Curated at build time from Wikimedia Commons quality
 * images (instant, no request); the live API is only a fallback, or used when
 * the page also needs the Wikipedia summary (opts.summary).
 */
export function usePhoto(d: Destination, opts: { n?: number; q?: string; summary?: boolean; width?: number } = {}) {
  const { lang } = useT();
  const hero = heroOf(d);
  const params = new URLSearchParams({ title: d.wiki, lang, id: d.id });
  if (opts.n) params.set("n", String(opts.n));
  if (opts.q) params.set("q", opts.q);
  const needApi = !hero || opts.summary || !!opts.n;
  const api = useFetch<PhotoData>(needApi ? `/api/photo?${params}` : null);
  if (!hero) return api;
  const data: PhotoData = { ...(api.data ?? { gallery: [] }), src: photoUrl(hero, opts.width ?? 960), credit: creditOf(hero), creditLink: hero.p };
  return { data, error: null, loading: false, summaryLoading: api.loading };
}

export function useHeart(id: string) {
  const { s, me, partner, update, toast } = useStore();
  const { tr } = useT();
  const who = s.hearts[id] ?? [];
  const mine = !!me && who.includes(me.id);
  const theirs = !!partner && who.includes(partner.id);
  const toggle = (name: string) => {
    if (!me) return;
    update(
      (p) => {
        const list = p.hearts[id] ?? [];
        const next = mine ? list.filter((x) => x !== me.id) : [...list, me.id];
        const hearts = { ...p.hearts };
        if (next.length) hearts[id] = next;
        else delete hearts[id];
        return { ...p, hearts };
      },
      mine ? undefined : { en: `hearted ${name}`, fr: `a aimé ${name}` },
    );
    if (!mine && theirs) toast({ text: tr(`It's a match: you both love ${name}!`, `C'est un match : vous aimez tous les deux ${name} !`), tone: "success" });
  };
  return { mine, theirs, toggle };
}

export function DestinationCard({ d, visa, month, priority, score }: { d: Destination; visa?: CoupleVisa | null; month?: number | null; priority?: boolean; score?: { score: number; parts: ScorePart[] } }) {
  const { s, partner } = useStore();
  const { tr, lang } = useT();
  const { data } = usePhoto(d);
  const heart = useHeart(d.id);
  const m = month ?? (s.trip.start ? Number(s.trip.start.slice(5, 7)) : null);
  const rating = m ? monthRating(d, m) : null;
  const mc = m ? monthClimate(d, m) : null;
  const total = estimateTotal(d, s.trip.nights, s.trip.level);
  const inShortlist = s.shortlist.includes(d.id);
  const sig = signals(d).slice(0, 2);

  return (
    <Link href={`/destinations/${d.id}`} className="group card card-hover relative flex flex-col overflow-hidden press" style={{ borderRadius: "var(--radius-lg)" }}>
      <div className="relative">
        <Photo src={data?.src} alt={d.name} className="aspect-[4/3] w-full" priority={priority} />
        <div className="absolute inset-0 scrim-b-soft opacity-80 transition-opacity group-hover:opacity-100" />
        <div className="absolute top-3 right-3 flex gap-2">
          <HeartButton
            size="sm"
            on={heart.mine}
            partnerOn={heart.theirs}
            onToggle={() => heart.toggle(dname(d, lang))}
            label={heart.mine ? tr(`Remove ${d.name} from hearts`, `Retirer ${d.name} des cœurs`) : tr(`Heart ${d.name}`, `Aimer ${d.name}`)}
          />
        </div>
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {inShortlist && <span className="badge badge-ink">{tr("Shortlisted", "Sélectionné")}</span>}
          {heart.theirs && partner && !inShortlist && (
            <span className="badge bg-white/90 text-sage-800 backdrop-blur">
              {tr(`${partner.name} likes it`, `${partner.name} aime`)}
            </span>
          )}
        </div>
        <div className="absolute right-3 bottom-3 left-3 flex items-end justify-between gap-2 text-white">
          <span className="text-[12.5px] font-medium opacity-90">
            {flag(d.countryCode)} {countryName(d.countryCode, lang)}
          </span>
          {rating && (
            <span className={cx("badge backdrop-blur-md", rating === "great" ? "bg-sage-600/90 text-white" : rating === "fine" ? "bg-white/85 text-ink" : "bg-black/45 text-white")}>
              {rating === "great" ? tr("Great in", "Idéal en") : rating === "fine" ? tr("OK in", "Correct en") : tr("Off-season in", "Hors saison en")} {MONTHS[lang][m! - 1]}
              {mc && <span className="num font-normal opacity-90"> · {Math.round(mc.hi)}°</span>}
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="display text-[20px] leading-snug">{dname(d, lang)}</h3>
          {score && <ScoreWhy score={score.score} parts={score.parts} align="end" compact className="mt-1 shrink-0" />}
        </div>
        <p className="mt-1 line-clamp-2 text-[13.5px] text-ink-3">{tagline(d, lang)}</p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3.5">
          <span className="badge badge-plain num">
            <Icon name="plane" size={12} /> {hoursLabel(d.flightHours)}
          </span>
          <Tip text={tr(`${s.trip.nights} nights, flights for two included`, `${s.trip.nights} nuits, vols pour deux compris`)}>
            <span className="badge badge-plain num">≈ {fmtMoney(Math.round(total / 100) * 100, lang)}</span>
          </Tip>
          {visa && <VisaBadge level={visa.level} lang={lang} />}
          {sig.map((x) => (
            <span key={x} className="badge badge-sage hidden sm:inline-flex">
              {SIGNAL_LABEL[x][lang]}
            </span>
          ))}
        </div>
      </div>
    </Link>
  );
}

export function CardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-2 p-4">
        <div className="skeleton h-5 w-2/3" />
        <div className="skeleton h-4 w-full" />
        <div className="skeleton h-6 w-1/2" />
      </div>
    </div>
  );
}
