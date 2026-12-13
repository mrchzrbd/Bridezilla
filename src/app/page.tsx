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
import { Avatar, Carousel, PopNumber, Ring, SectionHead, Tilt, cx } from "@/components/ui";
import { DestinationCard } from "@/components/DestinationCard";

const NEXT: Record<Stage, { href: string; icon: IconName; en: string; fr: string }> = {
  dream: { href: "/discover", icon: "compass", en: "Browse and heart a few places", fr: "Parcourir et mettre quelques cœurs" },
  narrow: { href: "/shortlist?tab=rank", icon: "list", en: "Shortlist and rank your favourites", fr: "Sélectionner et classer vos favoris" },
  choose: { href: "/shortlist?tab=decide", icon: "heart", en: "See where you agree and lock it in", fr: "Voir où vous êtes d'accord et valider" },
  plan: { href: "/plan", icon: "board", en: "Fill the trip board and book", fr: "Remplir le tableau et réserver" },
  ready: { href: "/plan?tab=documents", icon: "suitcase", en: "Final checks and packing", fr: "Dernières vérifications et valise" },
};

export default function Home() {
  const { s, me, partner, local, setLocal } = useStore();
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
  const hour = new Date().getHours();
  const hello = hour < 5 ? tr("Still up", "Encore debout") : hour < 12 ? tr("Good morning", "Bonjour") : hour < 18 ? tr("Hello", "Bonjour") : tr("Good evening", "Bonsoir");
  const guides = GUIDES.filter((g) => g.stage === stage || STAGES.indexOf(g.stage) === stageIdx + 1).slice(0, 3);

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="bg-grain-sage relative overflow-hidden rounded-[var(--radius-xl)] px-6 py-9 text-ivory md:px-12 md:py-14">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-clay-300/30 blur-3xl" />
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
        <section>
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
