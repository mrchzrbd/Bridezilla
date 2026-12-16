"use client";

import { useMemo, useState } from "react";
import type { Destination } from "@/data/types";
import { useT, fmtNum } from "@/lib/i18n";
import { dname } from "@/lib/logic";
import { useFetch } from "@/lib/useFetch";
import type { Area } from "@/lib/hotels";
import { Icon } from "@/components/Icon";
import { Empty, Skeleton, cx } from "@/components/ui";
import { SourceLine } from "@/components/Trust";
import type { Video } from "@/app/api/videos/route";
import { Voices } from "./sections";
import { commonsThumb } from "./decide";
import { useThings } from "./todo";

const taImg = (u: string | null) => (u ? `${u.split("?")[0]}?w=600&h=-1&s=1` : null);

/** What travellers say: hotel scores from Tripadvisor, the sights the world talks about, real trip reports on video. */
export function Reviews({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const hotels = useFetch<{ areas: Area[] }>(`/api/hotels?dest=${d.id}`);
  const { things } = useThings(d);
  const all = useMemo(() => (hotels.data?.areas ?? []).flatMap((a) => a.hotels).filter((h) => h.rating != null), [hotels.data]);
  const reviews = all.reduce((a, h) => a + h.reviews, 0);
  const avg = all.length ? all.reduce((a, h) => a + h.rating! * h.reviews, 0) / Math.max(1, reviews) : null;
  const bands = [
    { k: "4.5+", n: all.filter((h) => h.rating! >= 4.5).length },
    { k: "4–4.5", n: all.filter((h) => h.rating! >= 4 && h.rating! < 4.5).length },
    { k: "3.5–4", n: all.filter((h) => h.rating! >= 3.5 && h.rating! < 4).length },
    { k: "< 3.5", n: all.filter((h) => h.rating! < 3.5).length },
  ];
  const maxBand = Math.max(1, ...bands.map((b) => b.n));
  const loved = [...all].filter((h) => h.reviews >= 100).sort((a, b) => b.rating! - a.rating! || b.reviews - a.reviews).slice(0, 3);
  const famous = things.filter((t) => t.image && (t.fame ?? 0) > 0).sort((a, b) => (b.fame ?? 0) - (a.fame ?? 0)).slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* the scoreboard */}
        <div className="rounded-[22px] bg-sage-700 p-6 text-white">
          <p className="text-[11.5px] font-semibold tracking-[0.08em] uppercase opacity-70">{tr("Travellers' verdict on the hotels", "Le verdict des voyageurs sur les hôtels")}</p>
          {hotels.loading ? (
            <Skeleton className="mt-4 h-28 !bg-white/15" />
          ) : avg ? (
            <>
              <div className="mt-3 flex items-end gap-4">
                <p className="display num text-[64px] leading-none">{fmtNum(avg, lang, 1)}</p>
                <div className="pb-2">
                  <p className="flex gap-0.5">{Array.from({ length: 5 }, (_, i) => <span key={i} className={cx("size-3.5 rounded-full border-2 border-white", i < Math.round(avg) ? "bg-white" : "")} />)}</p>
                  <p className="mt-1 text-[13px] opacity-80">{tr(`${fmtNum(reviews, lang, 0)} reviews of ${all.length} places to stay`, `${fmtNum(reviews, lang, 0)} avis sur ${all.length} hébergements`)}</p>
                </div>
              </div>
              <div className="mt-5 space-y-1.5">
                {bands.map((b) => (
                  <div key={b.k} className="flex items-center gap-3 text-[12.5px]">
                    <span className="num w-12 shrink-0 opacity-80">{b.k}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/15"><span className="block h-full rounded-full bg-white" style={{ width: `${(b.n / maxBand) * 100}%` }} /></span>
                    <span className="num w-6 text-right opacity-80">{b.n}</span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[12.5px] opacity-80">
                {avg >= 4.4 ? tr("Hotels here are loved: it's hard to pick badly.", "Les hôtels ici sont adorés : difficile de mal choisir.") : avg >= 4 ? tr("Mostly good; read the recent reviews before booking.", "Plutôt bons ; lisez les avis récents avant de réserver.") : tr("Mixed: choose with care and read the reviews.", "Inégal : choisissez avec soin et lisez les avis.")}
              </p>
            </>
          ) : (
            <p className="mt-4 text-[14px] opacity-80">{tr("No hotel scores for this area yet.", "Pas encore de notes d'hôtels pour cette zone.")}</p>
          )}
        </div>

        {/* best loved */}
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-3">
          {hotels.loading
            ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[240px]" />)
            : loved.map((h, i) => (
                <a key={h.key} href={h.url} target="_blank" rel="noreferrer" className="group flex flex-col overflow-hidden rounded-[18px] border border-line bg-white">
                  <span className="relative block aspect-[4/3] overflow-hidden bg-linen">
                    {h.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={taImg(h.image)!} alt={h.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                    )}
                    <span className="absolute top-2 left-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold">{i === 0 ? tr("Most loved", "Le plus aimé") : `#${i + 1}`}</span>
                  </span>
                  <span className="flex flex-1 flex-col p-3">
                    <span className="line-clamp-2 text-[13.5px] leading-snug font-semibold">{h.name}</span>
                    <span className="mt-auto flex items-center gap-1.5 pt-2 text-[12px]">
                      <span className="num rounded-md bg-sage-700 px-1.5 py-0.5 font-semibold text-white">{fmtNum(h.rating!, lang, 1)}</span>
                      <span className="text-ink-3">{tr(`${fmtNum(h.reviews, lang, 0)} reviews`, `${fmtNum(h.reviews, lang, 0)} avis`)}</span>
                    </span>
                  </span>
                </a>
              ))}
        </div>
      </div>

      {famous.length > 0 && (
        <div>
          <p className="mb-3 text-[15px] font-semibold">{tr("What the world talks about here", "Ce dont le monde parle ici")}</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {famous.map((t, i) => (
              <a key={t.key} href="#do" className="group relative aspect-[3/4] overflow-hidden rounded-[18px] bg-ink text-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={commonsThumb(t.image!, 500)} alt={t.name} className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                <span className="absolute top-3 left-3 display text-[34px] leading-none opacity-90">{i + 1}</span>
                <span className="absolute right-3 bottom-3 left-3">
                  <span className="display block text-[19px] leading-tight">{t.name}</span>
                  <span className="text-[11.5px] opacity-75">{tr(`in ${t.fame} encyclopedias`, `dans ${t.fame} encyclopédies`)}</span>
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      <TripReports d={d} />

      <div>
        <p className="mb-3 text-[15px] font-semibold">{tr("Read more reviews and forums", "Plus d'avis et de forums")}</p>
        <Voices d={d} />
      </div>
      <SourceLine ids={["editorial"]} note={tr("hotel scores: Tripadvisor via Xotelo, live; fame: Wikidata; videos: YouTube", "notes d'hôtels : Tripadvisor via Xotelo, en direct ; notoriété : Wikidata ; vidéos : YouTube")} />
    </div>
  );
}

/** Real couples' trip reports: vlogs, what they spent, what they'd do differently. */
function TripReports({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const place = d.name.split(/ & | and /)[0];
  const tabs = [
    { k: "vlog", label: tr("Couples' vlogs", "Vlogs de couples"), q: `${place} honeymoon vlog couple` },
    { k: "report", label: tr("Trip reports", "Récits de voyage"), q: `${place} trip report 2 weeks itinerary` },
    { k: "mistakes", label: tr("Mistakes to avoid", "Erreurs à éviter"), q: `${place} mistakes to avoid tourists` },
    { k: "cost", label: tr("What it really cost", "Ce que ça a coûté"), q: `${place} how much we spent budget` },
    { k: "worth", label: tr("Worth it?", "Ça vaut le coup ?"), q: `is ${place} worth it honest review` },
    { k: "fr", label: tr("French couples", "Couples français"), q: `${dname(d, "fr").split(/ & | et /)[0]} voyage de noces vlog` },
  ];
  const [k, setK] = useState(tabs[0].k);
  const tab = tabs.find((t) => t.k === k)!;
  const { data, loading, error } = useFetch<{ videos: Video[] }>(`/api/videos?q=${encodeURIComponent(tab.q)}`);
  const [playing, setPlaying] = useState<string | null>(null);
  const vids = data?.videos ?? [];
  return (
    <div className="rounded-[22px] bg-ink p-5 text-ivory md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="display text-[26px] leading-none">{tr("Trip reports", "Récits de voyage")}</p>
        <div className="scroll-x flex gap-1.5">
          {tabs.map((t) => (
            <button key={t.k} onClick={() => { setK(t.k); setPlaying(null); }} className={cx("shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors", k === t.k ? "bg-ivory text-ink" : "bg-white/10 hover:bg-white/20")}>{t.label}</button>
          ))}
        </div>
      </div>
      {playing && (
        <div className="relative mt-4 aspect-video overflow-hidden rounded-[14px] bg-black">
          <iframe key={playing} src={`https://www.youtube-nocookie.com/embed/${playing}?autoplay=1&rel=0&modestbranding=1&hl=${lang}`} title="video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="absolute inset-0 h-full w-full" />
        </div>
      )}
      <div className="scroll-x mt-4 flex gap-3 pb-1">
        {loading && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[170px] w-[260px] shrink-0 !bg-white/10" />)}
        {!loading && (error || !vids.length) && <Empty icon="camera" title={tr("Videos didn't load", "Les vidéos n'ont pas chargé")} />}
        {vids.slice(0, 10).map((v) => (
          <button key={v.id} onClick={() => setPlaying(v.id)} className={cx("w-[260px] shrink-0 text-left", playing === v.id && "opacity-60")}>
            <span className="relative block overflow-hidden rounded-[12px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" className="aspect-video w-full object-cover" loading="lazy" />
              <span className="absolute inset-0 grid place-items-center"><span className="grid size-10 place-items-center rounded-full bg-white/90 text-ink"><Icon name="play" size={18} /></span></span>
              {v.length && <span className="num absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1 text-[10.5px]">{v.length}</span>}
            </span>
            <span className="mt-2 line-clamp-2 block text-[13px] leading-snug font-semibold">{v.title}</span>
            <span className="mt-0.5 block truncate text-[11.5px] text-ivory/60">{[v.channel, v.views, v.ago].filter(Boolean).join(" · ")}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
