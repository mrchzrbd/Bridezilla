"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import { GUIDES } from "@/data/guides";
import { useStore } from "@/lib/store";
import { daysUntil, fmtDate, fmtMoney, relTime, useT } from "@/lib/i18n";
import { STAGES, STAGE_LABEL, currentStage, type Stage } from "@/lib/model";
import { dname, tagline } from "@/lib/logic";
import { useForYou, type Pick, type Reason } from "@/lib/suggest";
import { ScoreWhy } from "@/components/Trust";
import { HONEYMOON_BOARD_ID, MEMO_HEX, bgClass, liveCards, liveLists } from "@/lib/boards";
import { usePlanner } from "./board/usePlanner";
import { countryName, flag } from "@/lib/countries";
import { VIBE_FR, VIBE_LABELS, type Vibe } from "@/data/types";
import { Icon, type IconName } from "@/components/Icon";
import { Avatar, Carousel, Checkbox, Photo, PopNumber, Tilt, cx } from "@/components/ui";
import { DestinationCard, usePhoto } from "@/components/DestinationCard";
import { LiveDot, LiveTile, useRates } from "@/components/Live";
import { useTripTasks } from "@/lib/tasks";
import type { Destination } from "@/data/types";
import { useDests } from "@/lib/useDest";
import { estimateTotal } from "@/lib/logic";
import { warmTrip } from "@/lib/warm";
import { SafeImg, commonsSrcs } from "@/components/SafeImg";

const NEXT: Record<Stage, { href: string; icon: IconName; en: string; fr: string }> = {
  dream: { href: "/shortlist?tab=swipe", icon: "sparkle", en: "Start swiping", fr: "Swiper" },
  narrow: { href: "/shortlist?tab=rank", icon: "list", en: "Rank your matches", fr: "Classer vos matchs" },
  choose: { href: "/shortlist?tab=decide", icon: "heart", en: "Lock it in", fr: "Valider" },
  plan: { href: "/board", icon: "board", en: "Book everything", fr: "Tout réserver" },
  ready: { href: "/plan?tab=ready", icon: "suitcase", en: "Final checks", fr: "Dernières vérifs" },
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
  const { picks: allPicks } = useForYou();
  const ideas = allPicks.filter((p) => !s.hearts[p.d.id]).slice(0, 10).map((p) => p.d);
  const mine = me ? Object.entries(s.hearts).filter(([id, w]) => w.includes(me.id) && BY_ID[id]).map(([id]) => BY_ID[id]) : [];
  const chosen = s.choice.destIds.map((id) => BY_ID[id]).filter(Boolean);
  // What's on their mind: the chosen trip, else matches, else own hearts, else best ideas.
  const focus: Destination[] = [...new Map([...chosen, ...matches, ...mine, ...ideas.slice(5)].map((d) => [d.id, d])).values()].slice(0, 4);
  const focusLabel = chosen.length ? tr("Your trip", "Votre voyage") : matches.length ? tr("Your matches", "Vos matchs") : mine.length ? tr("Your hearts", "Vos cœurs") : tr("Top ideas for July", "Les meilleures idées pour juillet");
  const rates = useRates();
  const { tasks, isDone } = useTripTasks();
  const todo = tasks.filter((t) => !isDone(t) && !["insurance", "tell-hotels"].includes(t.id) && !t.id.startsWith("passport-")).slice(0, 4);
  const { patchCard } = usePlanner();
  const hour = new Date().getHours();
  const hello = hour < 5 ? tr("Still up", "Encore debout") : hour < 12 ? tr("Good morning", "Bonjour") : hour < 18 ? tr("Hello", "Bonjour") : tr("Good evening", "Bonsoir");
  const picks = allPicks.filter((p) => !s.hearts[p.d.id]?.includes(me?.id ?? "") && !(s.passes[p.d.id] ?? []).includes(me?.id ?? ""));
  const todayIso = new Date().toISOString().slice(0, 10);
  const boardTasks = s.boards
    .filter((b) => !b.deleted)
    .flatMap((b) => liveCards(b).filter((c) => !c.complete && !b.lists.find((l) => l.id === c.listId)?.done).map((c) => ({ b, c })));
  const today = [
    ...boardTasks.map(({ b, c }) => ({
      key: "c" + c.id,
      text: c.title,
      due: c.due,
      board: `${b.emoji} ${b.name}`,
      done: (v: boolean) => v && patchCard(b.id, c.id, { complete: true }),
    })),
    ...todo.map((t) => ({
      key: "t" + t.id,
      text: L(t.text),
      due: t.due,
      board: tr("Papers", "Papiers"),
      done: (v: boolean) => update((p) => ({ ...p, tasks: { ...p.tasks, [t.id]: { done: v, by: me?.id ?? "", at: new Date().toISOString() } } }), v ? { en: `ticked “${t.text.en}”`, fr: `a coché « ${t.text.fr} »` } : undefined),
    })),
  ]
    .sort((x, y) => (x.due ?? "9").localeCompare(y.due ?? "9"))
    .slice(0, 6);
  const guides = GUIDES.filter((g) => g.stage === stage || STAGES.indexOf(g.stage) === stageIdx + 1).slice(0, 3);

  return (
    <div className="space-y-14">
      {/* Greeting + boarding pass */}
      <section className="relative isolate -mx-4 overflow-hidden px-4 pt-2 pb-10 md:mx-0 md:rounded-[var(--radius-xl)] md:px-10 md:pt-8 md:pb-12">
        <div className="bg-felt-home absolute inset-0 -z-20" />
        {focus[0] && <HeroBackdrop d={focus[0]} />}
        <p className="pt-4 text-[16px] text-ivory/80 md:pt-0">
          {hello} {me?.name} · <span className="italic">{L(me?.nickname)}</span>
        </p>
        <BoardingPass stage={stage} stageIdx={stageIdx} chosen={chosen} trip={trip} wedding={wedding} />
      </section>

      <HomeTrips />

      {/* Today: tasks + what the partner did */}
      <section className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-14">
        <div>
          <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2 className="display text-[26px]">{tr("To do", "À faire")}</h2>
            <Link href="/board" className="link-more text-[15px]"><span>{tr("Open the Planner", "Ouvrir le planner")}</span><Icon name="arrowRight" size={16} /></Link>
          </div>
          <ul>
            {today.map((t) => (
              <li key={t.key} className="flex items-start gap-3 border-b border-line/70 py-2.5 last:border-0">
                <div className="min-w-0 flex-1">
                  <Checkbox strike checked={false} onChange={t.done}>
                    {t.text}
                  </Checkbox>
                </div>
                {t.board && <span className="hidden text-[13.5px] text-ink-3 sm:inline">{t.board}</span>}
                {t.due && (
                  <span className={cx("badge num shrink-0", t.due < todayIso ? "badge-brick" : "badge-plain")}>
                    {t.due < todayIso ? tr("Late · ", "Retard · ") : ""}
                    {fmtDate(t.due, lang, { day: "numeric", month: "short" })}
                  </span>
                )}
              </li>
            ))}
            {!today.length && <li className="py-4 text-[15.5px] text-ink-3">{tr("Nothing due. Enjoy it.", "Rien à faire. Profitez-en.")}</li>}
          </ul>
          <BoardPeek />
        </div>
        <aside className="flex flex-col gap-8">
          {partner && (
            <div>
              <p className="mb-3 flex items-center gap-2 text-[15.5px] font-semibold">
                {news.length ? tr(`New from ${partner.name}`, `Du nouveau de ${partner.name}`) : tr("Lately", "Récemment")}
                {news.length > 0 && <span className="badge badge-clay num">{news.length}</span>}
              </p>
              <ul className="space-y-2.5">
                {(news.length ? news : recent).slice(0, 4).map((a) => {
                  const t = s.travellers.find((x) => x.id === a.who);
                  return (
                    <li key={a.at + a.who} className="flex items-start gap-2.5 text-[15.5px]">
                      <Avatar name={t?.name ?? "?"} size={24} tone={t?.id === s.travellers[0].id ? "clay" : "sage"} />
                      <span className="min-w-0 flex-1 leading-snug"><span className="font-semibold">{t?.name}</span> {L(a.text)} <span className="text-[13.5px] text-ink-3">· {relTime(a.at, lang)}</span></span>
                    </li>
                  );
                })}
                {!news.length && !recent.length && <li className="text-[15.5px] text-ink-3">{tr("Quiet so far.", "Calme pour l'instant.")}</li>}
              </ul>
            </div>
          )}
          <PinnedNotes />
        </aside>
      </section>

      {/* For you */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <h2 className="display text-[30px] leading-tight md:text-[36px]">{tr("Picked for you two", "Choisi pour vous deux")}</h2>
            <TasteLine />
          </div>
          <Link href="/discover" className="link-more text-[15.5px]"><span>{tr("All 103 places", "Les 103 destinations")}</span><Icon name="arrowRight" size={17} /></Link>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          {picks[0] && <BigPick p={picks[0]} />}
          <div className="flex flex-col">
            {picks.slice(1, 5).map((p) => <RowPick key={p.d.id} p={p} />)}
            <SwipeCta cards={picks.slice(5, 8).map((p) => p.d)} />
          </div>
        </div>
      </section>

      {/* Live now */}
      <section>
        <div className="mb-4 flex items-center gap-3">
          <h2 className="display text-[26px]">{tr("Over there, right now", "Là-bas, en ce moment")}</h2>
          <LiveDot />
        </div>
        <p className="mb-4 -mt-2 text-[15px] text-ink-3">{focusLabel}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {focus.map((d) => <LiveTile key={d.id} d={d} rates={rates.data?.rates} />)}
        </div>
      </section>

      {/* Matches */}
      {matches.length > 0 && (
        <section className="relative">
          <div aria-hidden className="bg-halftone pointer-events-none absolute -top-6 -right-4 -z-10 h-40 w-72 rounded-[var(--radius-xl)]" />
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="display text-[26px]">{tr("It's a match", "C'est un match")} <span className="num text-clay-500">{matches.length}</span></h2>
            <Link href="/shortlist?tab=hearts" className="link-more text-[15.5px]"><span>{tr("All matches", "Tous les matchs")}</span><Icon name="arrowRight" size={17} /></Link>
          </div>
          <Carousel label={tr("Matches", "Matchs")}>
            {matches.map((d, i) => <div key={d.id} className="w-[280px] md:w-[320px]">{i === 0 ? <Tilt><DestinationCard d={d} /></Tilt> : <DestinationCard d={d} />}</div>)}
          </Carousel>
        </section>
      )}

      {/* Guides: just a reading list */}
      <section className="border-t border-line pt-6">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-3">
          <p className="text-[15.5px] font-semibold">{tr("Worth reading now", "À lire maintenant")}</p>
          {guides.map((g) => (
            <Link key={g.id} href={`/guides/${g.id}`} className="link-more text-[15.5px]"><span>{L(g.title)}</span><span className="num text-[13.5px] font-normal text-ink-3">{g.minutes}′</span></Link>
          ))}
          <Link href="/guides" className="text-[15px] text-ink-3 underline-offset-4 hover:text-ink hover:underline">{tr("All guides", "Tous les guides")}</Link>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Boarding pass: the countdown, the route and the next step in one    */
/* ------------------------------------------------------------------ */
function code3(name: string) {
  return name.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
}

function BoardingPass({ stage, stageIdx, chosen, trip, wedding }: { stage: Stage; stageIdx: number; chosen: Destination[]; trip: number | null; wedding: number | null }) {
  const { s } = useStore();
  const { tr, L, lang } = useT();
  const [a, b] = s.travellers;
  const dest = chosen[0];
  const home = s.travellers[0]?.airport || "ORY";
  return (
    <div className="ticket mt-6 flex flex-col overflow-hidden rounded-[22px] bg-ivory text-ink md:flex-row" style={{ animation: "fade-up 500ms var(--ease-out) both" }}>
      {/* main part */}
      <div className="relative flex-1 p-5 md:p-7">
        <div className="flex items-center justify-between text-[13px] font-semibold tracking-[0.16em] text-ink-3 uppercase">
          <span>{tr("Boarding pass", "Carte d'embarquement")}</span>
          <span className="mono">HQ {s.wedding.date.slice(2, 4)}{s.wedding.date.slice(5, 7)}</span>
        </div>
        <div className="mt-5 grid grid-cols-[auto_1fr_auto] items-end gap-3 md:gap-6">
          <div>
            <p className="display num text-[54px] leading-none md:text-[76px]">{home}</p>
            <p className="mt-1 text-[14.5px] text-ink-3">{s.travellers[0]?.homeCity || "Paris"}</p>
          </div>
          <div className="relative mb-6 h-px border-t-2 border-dashed border-ink/20">
            <span className="absolute -top-[13px] left-1/2 grid h-6 w-6 -translate-x-1/2 place-items-center rounded-full bg-ivory text-clay-500">
              <Icon name="plane" size={20} className="rotate-45" />
            </span>
          </div>
          <div className="text-right">
            <p className={cx("display num text-[54px] leading-none md:text-[76px]", !dest && "text-clay-500")}>{dest ? code3(dname(dest, lang)) : "???"}</p>
            <p className="mt-1 text-[14.5px] text-ink-3">{dest ? dname(dest, lang) : tr("Still deciding", "À décider")}</p>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-dashed border-ink/15 pt-5 sm:grid-cols-4">
          <Cell k={tr("Passengers", "Passagers")} v={[a?.name, b?.name].filter(Boolean).join(" & ")} />
          <Cell k={tr("Wedding", "Mariage")} v={fmtDate(s.wedding.date, lang, { day: "numeric", month: "short", year: "numeric" })} sub={wedding != null && wedding >= 0 ? tr(`in ${wedding} days`, `dans ${wedding} jours`) : undefined} />
          <Cell k={tr("Departure", "Départ")} v={s.trip.start ? fmtDate(s.trip.start, lang, { day: "numeric", month: "short", year: "numeric" }) : "—"} sub={tr(`${s.trip.nights} nights`, `${s.trip.nights} nuits`)} />
          <Cell k={tr("Budget", "Budget")} v={fmtMoney(s.trip.budget, lang)} sub={tr("for two", "pour deux")} />
        </dl>
      </div>
      {/* tear-off stub */}
      <div className="relative flex flex-col justify-between gap-5 border-t-2 border-dashed border-ink/15 bg-linen p-5 md:w-[290px] md:border-t-0 md:border-l-2 md:p-7">
        <div>
          <p className="text-[13px] font-semibold tracking-[0.16em] text-ink-3 uppercase">{tr("Boarding in", "Embarquement dans")}</p>
          <p className="display num mt-1 text-[56px] leading-none"><PopNumber value={trip != null && trip >= 0 ? trip : 0} /><span className="ml-1.5 text-[18px] text-ink-3">{tr("days", "jours")}</span></p>
        </div>
        <div>
          <p className="text-[13px] font-semibold tracking-[0.16em] text-ink-3 uppercase">{tr("Gate", "Porte")} {stageIdx + 1}/5 · {L(STAGE_LABEL[stage])}</p>
          <div className="mt-2 flex gap-1" aria-hidden>
            {STAGES.map((st, i) => <span key={st} className={cx("h-1.5 flex-1 rounded-full", i < stageIdx ? "bg-sage-600" : i === stageIdx ? "bg-clay-500" : "bg-sand")} />)}
          </div>
          <Link href={NEXT[stage].href} className="btn btn-accent mt-4 w-full">
            {L(NEXT[stage])} <Icon name="arrowRight" size={16} />
          </Link>
        </div>
        <Barcode seed={s.wedding.date + (a?.name ?? "")} />
      </div>
    </div>
  );
}

function Cell({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div>
      <dt className="text-[13px] font-semibold tracking-[0.14em] text-ink-3 uppercase">{k}</dt>
      <dd className="mt-1 text-[16px] font-semibold">{v}</dd>
      {sub && <dd className="text-[14px] text-ink-3">{sub}</dd>}
    </div>
  );
}

function Barcode({ seed }: { seed: string }) {
  let h = 7;
  const bars = Array.from({ length: 46 }, (_, i) => {
    h = (h * 31 + seed.charCodeAt(i % seed.length)) % 997;
    return 1 + (h % 3);
  });
  return (
    <div aria-hidden className="flex h-10 items-stretch justify-between opacity-80">
      {bars.map((w, i) => <span key={i} className="bg-ink" style={{ width: w }} />)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
function BoardPeek() {
  const { s } = useStore();
  const { tr } = useT();
  const b = s.boards.find((x) => x.id === HONEYMOON_BOARD_ID && !x.deleted);
  if (!b) return null;
  const lists = liveLists(b);
  const total = Math.max(1, liveCards(b).length);
  return (
    <Link href="/board" className={cx("group mt-6 block overflow-hidden rounded-[var(--radius-lg)] p-4 text-white press", bgClass(b.bg))}>
      <div className="mb-3 flex items-center justify-between text-[15.5px] font-semibold">
        <span>{b.emoji} {b.name}</span>
        <Icon name="arrowRight" size={16} className="transition-transform group-hover:translate-x-1" />
      </div>
      <div className="flex items-end gap-2">
        {lists.map((l) => {
          const n = liveCards(b, l.id).length;
          return (
            <div key={l.id} className="min-w-0 flex-1">
              <div className="flex h-14 items-end">
                <span className="block w-full rounded-[5px] bg-ivory/90 transition-[height] duration-500 ease-[var(--ease-out)]" style={{ height: `${Math.max(10, (n / total) * 100)}%` }} />
              </div>
              <p className="mt-1.5 truncate text-[13.5px] font-semibold">{l.name} <span className="num opacity-70">{n}</span></p>
            </div>
          );
        })}
      </div>
      {!liveCards(b).length && <p className="mt-2 text-[14.5px] opacity-80">{tr("Empty for now", "Vide pour l'instant")}</p>}
    </Link>
  );
}

function PinnedNotes() {
  const { s } = useStore();
  const { tr } = useT();
  const notes = s.memos.filter((m) => !m.deleted && m.text.trim()).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 2);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[15.5px] font-semibold">{tr("Notes", "Notes")}</p>
        <Link href="/board?view=notes" className="link-more text-[14.5px]"><span>{notes.length ? tr("Wall", "Le mur") : tr("Write one", "En écrire une")}</span><Icon name="arrowRight" size={16} /></Link>
      </div>
      {notes.length ? (
        <div className="grid grid-cols-2 gap-3">
          {notes.map((m, i) => (
            <Link key={m.id} href="/board?view=notes" className="block rounded-[4px] p-3 text-[15.5px] leading-snug shadow-[0_8px_16px_-12px_rgb(30_34_25/0.5)] transition-transform hover:rotate-0" style={{ background: MEMO_HEX[m.color], transform: `rotate(${i ? 1.2 : -1}deg)`, fontFamily: "var(--font-display)" }}>
              <span className="line-clamp-4">{m.text}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-[15px] text-ink-3">{tr("Door codes, ideas, that wine's name.", "Codes, idées, le nom de ce vin.")}</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
function TasteLine() {
  const { taste } = useForYou();
  const { tr, lang } = useT();
  const v = (x: Vibe) => (lang === "fr" ? VIBE_FR[x] : VIBE_LABELS[x]).toLowerCase();
  if (taste.signals < 2) return <p className="mt-1 text-[15.5px] text-ink-3">{tr("By month, budget and distance. Swipe a few and it learns your taste.", "Selon le mois, le budget et la distance. Swipez un peu et il apprend vos goûts.")}</p>;
  return (
    <p className="mt-1 text-[15.5px] text-ink-3">
      {tr(`Learned from ${taste.signals} choices: `, `Appris de ${taste.signals} choix : `)}
      <span className="font-semibold text-sage-700">{taste.likes.map(v).join(", ")}</span>
      {taste.avoids.length > 0 && <>{tr(", less ", ", moins ")}<span className="font-semibold text-ink-2">{taste.avoids.map(v).join(", ")}</span></>}
    </p>
  );
}

function Why({ r }: { r: Reason[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {r.map((x) => (
        <span key={x.text} className={cx("badge", x.tone === "clay" ? "badge-clay" : x.tone === "sage" ? "badge-sage" : "badge-plain")}>
          <Icon name={x.icon} size={14} /> {x.text}
        </span>
      ))}
    </span>
  );
}

function BigPick({ p }: { p: Pick }) {
  const { lang } = useT();
  const { data } = usePhoto(p.d);
  return (
    <Link href={`/destinations/${p.d.id}`} className="group relative block min-h-[380px] overflow-hidden rounded-[var(--radius-xl)] text-white press">
      <Photo src={data?.src} alt={dname(p.d, lang)} className="absolute inset-0" />
      <div className="scrim-b absolute inset-0" />
      <span className="absolute top-4 right-4"><ScoreWhy score={p.score} parts={p.parts} align="end" className="bg-white/90! backdrop-blur-md" /></span>
      <div className="absolute inset-x-0 bottom-0 p-6">
        <p className="text-[14.5px] text-white/80">{flag(p.d.countryCode)} {countryName(p.d.countryCode, lang)}</p>
        <p className="display text-[34px] leading-tight">{dname(p.d, lang)}</p>
        <p className="mb-3 text-[16px] text-white/85">{tagline(p.d, lang)}</p>
        <Why r={p.reasons} />
      </div>
    </Link>
  );
}

function RowPick({ p }: { p: Pick }) {
  const { lang } = useT();
  const { data } = usePhoto(p.d);
  return (
    <Link href={`/destinations/${p.d.id}`} className="group flex items-center gap-4 border-b border-line py-3 first:pt-0 press">
      <Photo src={data?.src} alt={dname(p.d, lang)} className="h-[68px] w-[92px] shrink-0 rounded-[12px]" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="display truncate text-[19px] leading-tight">{dname(p.d, lang)}</span>
          <ScoreWhy score={p.score} parts={p.parts} compact />
        </p>
        <div className="mt-1.5"><Why r={p.reasons.slice(0, 2)} /></div>
      </div>
      <Icon name="arrowRight" size={16} className="text-ink-3 transition-transform group-hover:translate-x-1" />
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
        <p className="mt-1.5 text-[15px] text-ink-3">{tr("Yes or no, one card at a time. Matches show up for both of you.", "Oui ou non, une carte à la fois. Les matchs apparaissent pour vous deux.")}</p>
        <span className="link-more mt-3 text-[15px]"><span>{tr("Start swiping", "Commencer")}</span><Icon name="arrowRight" size={16} /></span>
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

/** The couple's own trips (any city, any combination), first thing after the pass. */
function HomeTrips() {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { get } = useDests();
  const trips = Object.values(s.trips ?? {}).filter((t) => t.stops.length).sort((a, b) => (b.at > a.at ? 1 : -1)).slice(0, 3);
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="display text-[30px] leading-tight md:text-[36px]">{trips.length ? tr("Your trips", "Vos voyages") : tr("Build your own trip", "Composez votre voyage")}</h2>
          <p className="mt-1 text-[16px] text-ink-3">{tr("Any city, island or region, alone or combined: Lisbon, or Lisbon + Madrid.", "N'importe quelle ville, île ou région, seule ou combinée : Lisbonne, ou Lisbonne + Madrid.")}</p>
        </div>
        {trips.length > 0 && <Link href="/discover?s=trips" className="link-more text-[15.5px]"><span>{tr("All our trips", "Tous nos voyages")}</span><Icon name="arrowRight" size={17} /></Link>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {trips.map((t) => {
          const d = get(t.id);
          const nights = t.stops.reduce((a, x) => a + x.nights, 0);
          const total = d ? Math.round(estimateTotal(d, nights, s.trip.level) / 50) * 50 : null;
          return (
            <Link key={t.id} href={`/destinations/${t.id}`} onPointerEnter={() => warmTrip(d)} onFocus={() => warmTrip(d)} onTouchStart={() => warmTrip(d)} className="card card-hover group overflow-hidden press">
              <div className="relative flex h-40 gap-0.5 bg-linen">
                {t.stops.slice(0, 3).map((x) => (
                  <SafeImg key={x.title} srcs={commonsSrcs(x.snap.image, 500)} alt="" className="h-full min-w-0 flex-1" fallback={<span className="bg-grain-sage absolute inset-0" />} />
                ))}
              </div>
              <div className="p-5">
                <p className="display text-[23px] leading-tight">{t.name || t.stops.map((x) => x.snap.name[lang]).join(" · ")}</p>
                <p className="mt-1.5 text-[15px] text-ink-3">
                  {[...new Set(t.stops.map((x) => x.snap.cc).filter(Boolean))].map((cc) => flag(cc!)).join(" ")} <span className="num">{nights}</span> {tr("nights", "nuits")}
                  {t.stops.length > 1 ? ` · ${t.stops.length} ${tr("stops", "étapes")}` : ""}
                  {total ? ` · ≈ ${fmtMoney(total, lang)}` : ""}
                </p>
                <span className="link-more mt-3 text-[15.5px]"><span>{tr("Open the trip", "Ouvrir le voyage")}</span><Icon name="arrowRight" size={16} /></span>
              </div>
            </Link>
          );
        })}
        <Link href="/discover?s=build" className={cx("group flex flex-col justify-between rounded-[var(--radius-lg)] bg-ink p-6 text-ivory press", !trips.length && "sm:col-span-2")}>
          <span className="grid size-12 place-items-center rounded-full bg-clay-500 text-white"><Icon name="plus" size={22} /></span>
          <span className="mt-8 block">
            <span className="display block text-[26px] leading-tight">{trips.length ? tr("Build another trip", "Composer un autre voyage") : tr("Build a trip", "Composer un voyage")}</span>
            <span className="mt-1 block text-[15px] text-ivory/70">{tr("Add places in order; months, flights, budget and papers adapt.", "Ajoutez des lieux dans l'ordre ; mois, vols, budget et papiers s'adaptent.")}</span>
          </span>
        </Link>
      </div>
    </section>
  );
}
