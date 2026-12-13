"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import { GUIDES } from "@/data/guides";
import { useStore } from "@/lib/store";
import { daysUntil, fmtDate, relTime, useT, MONTHS_LONG } from "@/lib/i18n";
import { STAGES, STAGE_LABEL, currentStage, type Stage } from "@/lib/model";
import { fitScore } from "@/lib/logic";
import { Icon, type IconName } from "@/components/Icon";
import { Avatar, Carousel, Checkbox, PopNumber, Ring, SectionHead, Tilt, cx } from "@/components/ui";
import { DestinationCard, usePhoto } from "@/components/DestinationCard";
import { LiveDot, LiveTile, useRates } from "@/components/Live";
import { useTripTasks } from "@/lib/tasks";
import type { Destination } from "@/data/types";

const NEXT: Record<Stage, { href: string; icon: IconName; en: string; fr: string }> = {
  dream: { href: "/shortlist?tab=swipe", icon: "sparkle", en: "Swipe through places, yes or no", fr: "Swiper les destinations, oui ou non" },
  narrow: { href: "/shortlist?tab=rank", icon: "list", en: "Shortlist your matches and rank them", fr: "Sélectionner vos matchs et les classer" },
  choose: { href: "/shortlist?tab=decide", icon: "heart", en: "See where you agree and lock it in", fr: "Voir où vous êtes d'accord et valider" },
  plan: { href: "/plan", icon: "board", en: "Fill the trip board and book", fr: "Remplir le tableau et réserver" },
  ready: { href: "/plan?tab=documents", icon: "suitcase", en: "Final checks and packing", fr: "Dernières vérifications et valise" },
};

export default function Home() {
  const { s, me, partner, local, setLocal, update } = useStore();
  const { tr, L, lang } = useT();
  const stage = currentStage(s);
  const stageIdx = STAGES.indexOf(stage);
  const wedding = daysUntil(s.wedding.date);
  const trip = daysUntil(s.trip.start);
  const seen = useRef(local.lastSeen);

  useEffect(() => {
    const t = setTimeout(() => setLocal({ lastSeen: new Date().toISOString() }), 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const news = s.activity.filter((a) => a.who !== me?.id && (!seen.current || a.at > seen.current)).slice(0, 6);
  const recent = s.activity.slice(0, 6);
  const matches = Object.entries(s.hearts).filter(([id, w]) => w.length >= 2 && BY_ID[id]).map(([id]) => BY_ID[id]);
  const month = s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7;
  const ideas = useMemo(
    () => ALL.filter((d) => !s.hearts[d.id]).map((d) => ({ d, f: fitScore(d, { month, nights: s.trip.nights, budget: s.trip.budget }) })).sort((a, b) => b.f - a.f).slice(0, 10).map((x) => x.d),
    [s.hearts, month, s.trip.nights, s.trip.budget],
  );
  const mine = me ? Object.entries(s.hearts).filter(([id, w]) => w.includes(me.id) && BY_ID[id]).map(([id]) => BY_ID[id]) : [];
  const chosen = s.choice.destIds.map((id) => BY_ID[id]).filter(Boolean);
  // What's on their mind: the chosen trip, else matches, else own hearts, else best ideas.
  const focus: Destination[] = [...new Map([...chosen, ...matches, ...mine, ...ideas].map((d) => [d.id, d])).values()].slice(0, 4);
  const focusLabel = chosen.length ? tr("Your trip", "Votre voyage") : matches.length ? tr("Your matches", "Vos matchs") : mine.length ? tr("Your hearts", "Vos cœurs") : tr("Top ideas for July", "Les meilleures idées pour juillet");
  const rates = useRates();
  const { tasks, isDone } = useTripTasks();
  const todo = tasks.filter((t) => !isDone(t)).slice(0, 4);
  const hour = new Date().getHours();
  const hello = hour < 5 ? tr("Still up", "Encore debout") : hour < 12 ? tr("Good morning", "Bonjour") : hour < 18 ? tr("Hello", "Bonjour") : tr("Good evening", "Bonsoir");
  const guides = GUIDES.filter((g) => g.stage === stage || STAGES.indexOf(g.stage) === stageIdx + 1).slice(0, 3);

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="bg-grain-sage relative isolate overflow-hidden rounded-[var(--radius-xl)] px-6 py-9 text-ivory md:px-12 md:py-14">
        {focus[0] && <HeroBackdrop d={focus[0]} />}
        <div className="absolute -top-24 -right-24 -z-10 h-72 w-72 rounded-full bg-clay-300/30 blur-3xl" />
        <p className="eyebrow mb-3 text-ivory/70">{fmtDate(new Date().toISOString().slice(0, 10), lang, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="display max-w-3xl text-[38px] leading-[1.05] md:text-[56px]">
          {hello} {me?.name},<br />
          <span className="italic text-clay-200">{L(me?.nickname) || tr("ready to dream?", "prête à rêver ?")}</span>
        </h1>
        <div className="mt-9 flex flex-wrap gap-x-10 gap-y-5">
          {wedding != null && wedding >= 0 && (
            <Countdown n={wedding} label={tr("days to the wedding", "jours avant le mariage")} />
          )}
          {trip != null && trip >= 0 && <Countdown n={trip} label={tr("days to take-off", "jours avant le départ")} />}
          <div>
            <p className="display num text-[40px] leading-none md:text-[52px]"><PopNumber value={Object.keys(s.hearts).length} /></p>
            <p className="mt-1.5 text-[13px] text-ivory/75">{tr("places hearted", "destinations aimées")}</p>
          </div>
        </div>
      </section>

      {/* Stage tracker */}
      <section>
        <SectionHead eyebrow={tr("Where you are", "Où vous en êtes")} title={L(STAGE_LABEL[stage])} sub={L(STAGE_LABEL[stage].hint)} />
        <ol className="grid grid-cols-5 gap-2">
          {STAGES.map((st, i) => (
            <li key={st} className="flex flex-col gap-2">
              <span className={cx("h-1.5 rounded-full transition-colors duration-500", i < stageIdx ? "bg-sage-600" : i === stageIdx ? "bg-clay-500" : "bg-sand")} />
              <span className={cx("text-[12px] font-medium md:text-[13px]", i === stageIdx ? "text-ink" : "text-ink-3")}>{L(STAGE_LABEL[st])}</span>
            </li>
          ))}
        </ol>
        <Link href={NEXT[stage].href} className="card card-hover group mt-5 flex items-center gap-4 p-5 press">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-clay-50 text-clay-600"><Icon name={NEXT[stage].icon} size={22} /></span>
          <span className="flex-1">
            <span className="eyebrow block">{tr("Next step", "Prochaine étape")}</span>
            <span className="mt-0.5 block text-[16px] font-semibold">{L(NEXT[stage])}</span>
          </span>
          <Icon name="arrowRight" className="text-ink-3 transition-transform group-hover:translate-x-1" />
        </Link>
      </section>

      {/* Live now */}
      <section>
        <SectionHead
          eyebrow={<span className="flex items-center gap-3">{focusLabel}<LiveDot /></span>}
          title={tr("Right now over there", "En ce moment, là-bas")}
          sub={tr("Weather, local time and today's exchange rate, updated live.", "Météo, heure locale et taux de change du jour, en direct.")}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          {focus.map((d) => <LiveTile key={d.id} d={d} rates={rates.data?.rates} />)}
        </div>
      </section>

      {/* To do + swipe */}
      <section className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-semibold">{tr("To do next", "À faire ensuite")}</p>
            <Link href="/plan?tab=documents" className="link-more text-[13px]"><span>{tr("All tasks", "Toutes les tâches")}</span><Icon name="arrowRight" size={14} /></Link>
          </div>
          <ul className="divide-y divide-line">
            {todo.map((t) => (
              <li key={t.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <Checkbox strike checked={false} onChange={(v) => update((p) => ({ ...p, tasks: { ...p.tasks, [t.id]: { done: v, by: me?.id ?? "", at: new Date().toISOString() } } }), v ? { en: `ticked “${t.text.en}”`, fr: `a coché « ${t.text.fr} »` } : undefined)}>
                    {L(t.text)}
                  </Checkbox>
                </div>
                {t.due && <span className={cx("badge num shrink-0", t.due < new Date().toISOString().slice(0, 10) ? "badge-brick" : "badge-plain")}>{fmtDate(t.due, lang, { day: "numeric", month: "short" })}</span>}
              </li>
            ))}
          </ul>
        </div>
        <SwipeCta cards={ideas.slice(0, 3)} />
      </section>

      {/* News from the partner */}
      {partner && (news.length > 0 || recent.length > 0) && (
        <section className="grid gap-5 md:grid-cols-[1fr_1fr]">
          <div className="card p-5">
            <p className="mb-4 flex items-center gap-2 font-semibold">
              {news.length ? tr(`New from ${partner.name}`, `Du nouveau de ${partner.name}`) : tr("Latest activity", "Activité récente")}
              {news.length > 0 && <span className="badge badge-clay">{news.length}</span>}
            </p>
            <ul className="space-y-3">
              {(news.length ? news : recent).map((a) => {
                const t = s.travellers.find((x) => x.id === a.who);
                return (
                  <li key={a.at + a.who} className="flex items-center gap-3 text-[14px]">
                    <Avatar name={t?.name ?? "?"} size={28} tone={t?.id === s.travellers[0].id ? "clay" : "sage"} />
                    <span className="flex-1"><span className="font-semibold">{t?.name}</span> {L(a.text)}</span>
                    <span className="text-[12px] whitespace-nowrap text-ink-3">{relTime(a.at, lang)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="card p-5">
            <p className="mb-4 font-semibold">{tr("At a glance", "En un coup d'œil")}</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              <Glance href="/shortlist?tab=hearts" value={matches.length} label={tr("matches", "matchs")} ring={Math.min(1, matches.length / 5)} />
              <Glance href="/shortlist?tab=rank" value={s.shortlist.length} label={tr("shortlisted", "sélectionnées")} ring={Math.min(1, s.shortlist.length / 5)} />
              <Glance href="/plan" value={s.items.filter((i) => i.status === "booked" || i.status === "confirmed").length} label={tr("booked", "réservés")} ring={s.items.length ? s.items.filter((i) => i.status === "booked" || i.status === "confirmed").length / s.items.length : 0} />
            </div>
          </div>
        </section>
      )}

      {/* Matches */}
      {matches.length > 0 && (
        <section className="relative">
          <div aria-hidden className="bg-halftone pointer-events-none absolute -top-6 -right-4 -z-10 h-40 w-72 rounded-[var(--radius-xl)]" />
          <SectionHead eyebrow={tr("You both love these", "Vous les aimez tous les deux")} title={tr("It's a match", "C'est un match")} action={<Link href="/shortlist?tab=hearts" className="link-more text-[14px]"><span>{tr("All hearts", "Tous les cœurs")}</span><Icon name="arrowRight" size={15} /></Link>} />
          <Carousel label={tr("Matches", "Matchs")}>
            {matches.map((d) => <div key={d.id} className="w-[280px] md:w-[320px]"><DestinationCard d={d} /></div>)}
          </Carousel>
        </section>
      )}

      {/* Inspiration */}
      <section>
        <SectionHead
          eyebrow={tr(`Good in ${MONTHS_LONG.en[month - 1]}, fits your budget`, `Bien en ${MONTHS_LONG.fr[month - 1]}, dans votre budget`)}
          title={tr("Ideas for you two", "Des idées pour vous deux")}
          action={<Link href="/discover" className="link-more text-[14px]"><span>{tr("Discover all", "Tout découvrir")}</span><Icon name="arrowRight" size={15} /></Link>}
        />
        <Carousel label={tr("Ideas", "Idées")}>
          {ideas.map((d, i) => (
            <div key={d.id} className="w-[280px] md:w-[320px]">
              {i === 0 ? <Tilt><DestinationCard d={d} /></Tilt> : <DestinationCard d={d} />}
            </div>
          ))}
        </Carousel>
      </section>

      {/* Guides for this stage */}
      <section>
        <SectionHead eyebrow={tr("Good to read now", "À lire maintenant")} title={tr("Guides", "Guides")} action={<Link href="/guides" className="link-more text-[14px]"><span>{tr("Library", "Bibliothèque")}</span><Icon name="arrowRight" size={15} /></Link>} />
        <div className="grid gap-4 md:grid-cols-3">
          {guides.map((g) => (
            <Link key={g.id} href={`/guides/${g.id}`} className="card card-hover group p-5 press">
              <Icon name={g.icon} className="mb-3 text-sage-600" size={22} />
              <p className="text-[16px] font-semibold">{L(g.title)}</p>
              <p className="mt-1 text-[13.5px] text-ink-3">{L(g.summary)}</p>
              <span className="link-more mt-3 text-[13px]"><span>{tr(`${g.minutes} min read`, `${g.minutes} min de lecture`)}</span><Icon name="arrowRight" size={14} /></span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Countdown({ n, label }: { n: number; label: string }) {
  return (
    <div>
      <p className="display num text-[40px] leading-none md:text-[52px]"><PopNumber value={n} /></p>
      <p className="mt-1.5 text-[13px] text-ivory/75">{label}</p>
    </div>
  );
}

function Glance({ href, value, label, ring }: { href: string; value: number; label: string; ring: number }) {
  return (
    <Link href={href} className="flex flex-col items-center gap-2 rounded-[var(--radius-md)] p-2 transition-colors hover:bg-linen">
      <Ring value={ring} size={56} stroke={5}><span className="num text-[15px]">{value}</span></Ring>
      <span className="text-[12.5px] text-ink-3">{label}</span>
    </Link>
  );
}

/** The focus destination's photo, blurred into the hero: a calm, specific backdrop. */
function HeroBackdrop({ d }: { d: Destination }) {
  const { data } = usePhoto(d);
  if (!data?.src) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <div aria-hidden className="absolute inset-0 -z-20" style={{ animation: "fade-in 900ms var(--ease-out) both" }}>
        <img src={data.src} alt="" className="h-full w-full scale-125 object-cover opacity-70" style={{ filter: "blur(32px) saturate(1.1)" }} />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-sage-900/80 via-sage-800/55 to-clay-700/40" />
    </>
  );
}

/** Three photos stacked; hovering fans them out like a hand of cards. */
function SwipeCta({ cards }: { cards: Destination[] }) {
  const { s, me } = useStore();
  const { tr } = useT();
  const left = me ? Object.keys(BY_ID).filter((id) => !(s.hearts[id] ?? []).includes(me.id) && !(s.passes[id] ?? []).includes(me.id)).length : 0;
  return (
    <Link href="/shortlist?tab=swipe" className="card card-hover group bg-contour relative flex items-center gap-5 overflow-hidden p-5 press">
      <div className="relative h-[150px] w-[118px] shrink-0">
        {cards.map((d, i) => <StackCard key={d.id} d={d} i={i} />)}
      </div>
      <div className="min-w-0">
        <p className="eyebrow">{tr("Swipe together", "Swiper à deux")}</p>
        <p className="display mt-1 text-[24px] leading-tight">{left ? tr(`${left} places to swipe`, `${left} destinations à swiper`) : tr("All swiped!", "Tout est swipé !")}</p>
        <p className="mt-1.5 text-[13.5px] text-ink-3">{tr("Yes or no, one card at a time. Matches show up for both of you.", "Oui ou non, une carte à la fois. Les matchs apparaissent pour vous deux.")}</p>
        <span className="link-more mt-3 text-[13.5px]"><span>{tr("Start swiping", "Commencer")}</span><Icon name="arrowRight" size={14} /></span>
      </div>
    </Link>
  );
}
function StackCard({ d, i }: { d: Destination; i: number }) {
  const { data } = usePhoto(d);
  const rest = [-4, 3, -1][i];
  const fan = [-14, 0, 14][i];
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-[14px] bg-linen shadow-[var(--shadow-2)] ring-2 ring-white transition-transform duration-500 ease-[var(--ease-spring)] [transform:rotate(var(--r))] group-hover:[transform:translateX(var(--x))_rotate(var(--f))]"
      style={{ zIndex: 3 - i, ["--r" as string]: `${rest}deg`, ["--f" as string]: `${fan}deg`, ["--x" as string]: `${(i - 1) * 22}px` }}
    >
      {data?.src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.src} alt="" className="h-full w-full object-cover" />
      )}
    </div>
  );
}
