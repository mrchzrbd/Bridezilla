"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { fmtMoney, MONTHS, useT } from "@/lib/i18n";
import { dname, estimateTotal, fitScore, hoursLabel, monthRating, signals, SIGNAL_LABEL, tagline } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { Icon } from "@/components/Icon";
import { Avatar, Confetti, Empty, Modal, Photo, PopNumber, cx } from "@/components/ui";
import { usePhoto } from "@/components/DestinationCard";
import { VisaBadge, useCoupleVisa } from "@/components/Visa";

type Verdict = "yes" | "no";
const THRESHOLD = 110;

/**
 * Swipe deck: the fastest way for two people to find where they agree.
 * Each partner swipes on their own phone; a place both say yes to is a match.
 */
export function Swipe({ onSeeMatches }: { onSeeMatches: () => void }) {
  const { s, me, partner, update } = useStore();
  const { tr, lang } = useT();
  const [history, setHistory] = useState<{ id: string; v: Verdict }[]>([]);
  const [match, setMatch] = useState<Destination | null>(null);
  const [fire, setFire] = useState(0);
  const month = s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7;

  // Partner's yeses first (matches come quickly), then best fit for the trip.
  const deck = useMemo(() => {
    if (!me) return [];
    const seen = (d: Destination) => (s.hearts[d.id] ?? []).includes(me.id) || (s.passes[d.id] ?? []).includes(me.id);
    const fit = (d: Destination) => fitScore(d, { month, nights: s.trip.nights, budget: s.trip.budget });
    const partnerYes = (d: Destination) => (partner && (s.hearts[d.id] ?? []).includes(partner.id) ? 1 : 0);
    return ALL.filter((d) => !seen(d)).sort((a, b) => partnerYes(b) - partnerYes(a) || fit(b) - fit(a));
    // Only re-sort when the person changes, so cards don't jump while swiping.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);
  const [pos, setPos] = useState(0);
  const remaining = deck.slice(pos).filter((d) => me && !(s.hearts[d.id] ?? []).includes(me.id) && !(s.passes[d.id] ?? []).includes(me.id));
  const visible = remaining.slice(0, 3);
  const visa = useCoupleVisa(visible);
  const decided = me ? Object.values(s.hearts).filter((w) => w.includes(me.id)).length + Object.values(s.passes).filter((w) => w.includes(me.id)).length : 0;
  const matches = Object.values(s.hearts).filter((w) => w.length >= 2).length;

  const decide = useCallback(
    (d: Destination, v: Verdict) => {
      if (!me) return;
      setHistory((h) => [...h, { id: d.id, v }].slice(-20));
      setPos((p) => p + 1);
      if (v === "yes") {
        const isMatch = !!partner && (s.hearts[d.id] ?? []).includes(partner.id);
        update(
          (p) => ({ ...p, hearts: { ...p.hearts, [d.id]: [...new Set([...(p.hearts[d.id] ?? []), me.id])] } }),
          isMatch ? { en: `matched on ${d.name}`, fr: `a un match sur ${dname(d, "fr")}` } : { en: `said yes to ${d.name}`, fr: `a dit oui à ${dname(d, "fr")}` },
        );
        if (isMatch) {
          setMatch(d);
          setFire((f) => f + 1);
        }
      } else {
        update((p) => ({ ...p, passes: { ...p.passes, [d.id]: [...new Set([...(p.passes[d.id] ?? []), me.id])] } }));
      }
    },
    [me, partner, s.hearts, update],
  );

  const undo = () => {
    const last = history[history.length - 1];
    if (!last || !me) return;
    setHistory((h) => h.slice(0, -1));
    update((p) => {
      const key = last.v === "yes" ? "hearts" : "passes";
      const list = (p[key][last.id] ?? []).filter((x) => x !== me.id);
      const next = { ...p[key] };
      if (list.length) next[last.id] = list;
      else delete next[last.id];
      return { ...p, [key]: next };
    });
    setPos((p) => Math.max(0, p - 1));
  };

  if (!me) return null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,440px)_1fr] lg:items-start">
      <div className="bg-dots -mx-4 rounded-[var(--radius-xl)] px-4 pt-6 pb-5 md:mx-0">
        <div className="relative mx-auto aspect-[3/4.2] w-full max-w-[400px]">
          {visible.length === 0 ? (
            <div className="absolute inset-0 grid place-items-center">
              <Empty
                icon="check"
                title={tr("You've seen every place", "Vous avez tout vu")}
                body={tr("Your yeses are in Hearts. Now shortlist and rank them.", "Vos oui sont dans Cœurs. Place à la sélection et au classement.")}
                action={<button className="btn btn-primary" onClick={onSeeMatches}>{tr("See our hearts", "Voir nos cœurs")}</button>}
              />
            </div>
          ) : (
            visible
              .map((d, i) => <SwipeCard key={d.id} d={d} depth={i} month={month} visaLevel={visa.get(d)?.level ?? null} onDecide={(v) => decide(d, v)} />)
              .reverse()
          )}
        </div>
        {visible.length > 0 && (
          <div className="mt-6 flex items-center justify-center gap-4">
            <RoundButton label={tr("Undo", "Annuler")} onClick={undo} disabled={!history.length} small>
              <Icon name="undo" size={18} />
            </RoundButton>
            <RoundButton label={tr("Not for us", "Pas pour nous")} onClick={() => decide(visible[0], "no")} tone="no">
              <Icon name="x" size={26} strokeWidth={2.4} />
            </RoundButton>
            <RoundButton label={tr("Yes!", "Oui !")} onClick={() => decide(visible[0], "yes")} tone="yes">
              <Icon name="heart" size={26} fill="currentColor" />
            </RoundButton>
            <Link href={`/destinations/${visible[0].id}`} aria-label={tr("Open the full guide", "Ouvrir le guide complet")} className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink-2 shadow-[var(--shadow-1)] transition-transform hover:scale-105 active:scale-95">
              <Icon name="info" size={18} />
            </Link>
          </div>
        )}
        <p className="mt-4 text-center text-[12.5px] text-ink-3">{tr("Drag the card, or use ← and → on a keyboard", "Faites glisser la carte, ou utilisez ← et → au clavier")}</p>
      </div>

      <aside className="space-y-4">
        <div className="card flex items-center gap-5 p-5">
          <div>
            <p className="display num text-[40px] leading-none"><PopNumber value={matches} /></p>
            <p className="mt-1 text-[13px] text-ink-3">{tr("matches so far", "matchs pour l'instant")}</p>
          </div>
          <div className="h-12 w-px bg-line" />
          <div className="flex-1">
            <p className="text-[14px] font-semibold">{tr(`${decided} of ${ALL.length} seen`, `${decided} sur ${ALL.length} vues`)}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand">
              <div className="h-full rounded-full bg-sage-600 transition-[width] duration-500" style={{ width: `${(decided / ALL.length) * 100}%` }} />
            </div>
          </div>
        </div>
        <div className="card p-5">
          <p className="mb-2 font-semibold">{tr("How it works", "Comment ça marche")}</p>
          <ol className="space-y-2.5 text-[14px] text-ink-2">
            <li className="flex gap-3"><span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sage-100 text-[12px] font-bold text-sage-800">1</span>{tr("Each of you swipes on your own phone. Nobody sees the other's no.", "Chacun swipe sur son téléphone. Personne ne voit les non de l'autre.")}</li>
            <li className="flex gap-3"><span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sage-100 text-[12px] font-bold text-sage-800">2</span>{tr(`When you both say yes, it's a match, and ${partner?.name ?? "your partner"} sees it too.`, `Quand vous dites oui tous les deux, c'est un match, et ${partner?.name ?? "l'autre"} le voit aussi.`)}</li>
            <li className="flex gap-3"><span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sage-100 text-[12px] font-bold text-sage-800">3</span>{tr("Matches go to the shortlist, where you each rank them and decide.", "Les matchs passent dans la sélection, où vous les classez chacun avant de décider.")}</li>
          </ol>
        </div>
        <p className="text-[12.5px] text-ink-3">
          {tr(`Cards are sorted for ${MONTHS.en[month - 1]}, ${s.trip.nights} nights and your budget.`, `Les cartes sont triées pour ${MONTHS.fr[month - 1]}, ${s.trip.nights} nuits et votre budget.`)}{" "}
          <Link href="/account#trip" className="font-medium text-sage-700 underline">{tr("Change", "Modifier")}</Link>
        </p>
      </aside>

      <Confetti fire={fire} />
      <Modal open={!!match} onClose={() => setMatch(null)} size="sm" bare>
        {match && (
          <div className="bg-grain-clay overflow-hidden rounded-[var(--radius-xl)] p-7 text-center text-ivory">
            <div className="mb-4 flex justify-center">
              <div className="flex -space-x-3">
                <Avatar name={me.name} tone={me.id === s.travellers[0].id ? "clay" : "sage"} size={56} ring />
                {partner && <Avatar name={partner.name} tone={partner.id === s.travellers[0].id ? "clay" : "sage"} size={56} ring />}
              </div>
            </div>
            <p className="eyebrow text-ivory/75">{tr("You both said yes", "Vous avez dit oui tous les deux")}</p>
            <h2 className="display mt-1 text-[40px] leading-none italic">{tr("It's a match!", "C'est un match !")}</h2>
            <p className="mt-3 text-[16px]">{flag(match.countryCode)} {dname(match, lang)}</p>
            <div className="mt-6 flex flex-col gap-2">
              <Link href={`/destinations/${match.id}`} className="btn bg-ivory text-ink hover:bg-white">{tr("Open the guide", "Ouvrir le guide")}</Link>
              <button className="btn text-ivory/90 hover:bg-white/10" onClick={() => setMatch(null)}>{tr("Keep swiping", "Continuer")}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function RoundButton({ children, label, onClick, tone, small, disabled }: { children: React.ReactNode; label: string; onClick: () => void; tone?: "yes" | "no"; small?: boolean; disabled?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "grid place-items-center rounded-full bg-white shadow-[var(--shadow-2)] transition-[transform,box-shadow] duration-200 ease-[var(--ease-spring)] hover:scale-110 active:scale-90 disabled:opacity-40 disabled:hover:scale-100",
        small ? "h-11 w-11 text-ink-2" : "h-16 w-16",
        tone === "yes" && "text-clay-500 hover:shadow-[0_10px_30px_-8px_rgb(184_92_56/0.55)]",
        tone === "no" && "text-ink-2 hover:shadow-[0_10px_30px_-8px_rgb(30_34_25/0.35)]",
      )}
    >
      {children}
    </button>
  );
}

function SwipeCard({ d, depth, month, visaLevel, onDecide }: { d: Destination; depth: number; month: number; visaLevel: Parameters<typeof VisaBadge>[0]["level"] | null; onDecide: (v: Verdict) => void }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const { data } = usePhoto(d);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [drag, setDrag] = useState(false);
  const [gone, setGone] = useState<Verdict | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const top = depth === 0;

  const fly = useCallback(
    (v: Verdict) => {
      setGone(v);
      setTimeout(() => onDecide(v), 260);
    },
    [onDecide],
  );

  useEffect(() => {
    if (!top) return;
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (e.key === "ArrowRight") fly("yes");
      if (e.key === "ArrowLeft") fly("no");
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [top, fly]);

  const rating = monthRating(d, month);
  const total = estimateTotal(d, s.trip.nights, s.trip.level);
  const sig = signals(d).slice(0, 2);
  const x = gone ? (gone === "yes" ? 700 : -700) : dx;
  const y = gone ? dy + 60 : dy;
  const rot = x / 18;
  const yes = Math.max(0, Math.min(1, x / THRESHOLD));
  const no = Math.max(0, Math.min(1, -x / THRESHOLD));

  return (
    <div
      className={cx("absolute inset-0 touch-none select-none", top ? "cursor-grab active:cursor-grabbing" : "pointer-events-none")}
      style={{
        transform: top ? `translate(${x}px, ${y}px) rotate(${rot}deg)` : `translateY(${depth * 14}px) scale(${1 - depth * 0.05})`,
        transition: drag ? "none" : "transform 380ms var(--ease-out), opacity 300ms",
        opacity: gone ? 0 : 1 - depth * 0.15,
        zIndex: 10 - depth,
      }}
      onPointerDown={(e) => {
        if (!top) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY };
        setDrag(true);
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        setDx(e.clientX - start.current.x);
        setDy((e.clientY - start.current.y) * 0.3);
      }}
      onPointerUp={() => {
        if (!start.current) return;
        start.current = null;
        setDrag(false);
        if (dx > THRESHOLD) fly("yes");
        else if (dx < -THRESHOLD) fly("no");
        else {
          setDx(0);
          setDy(0);
        }
      }}
      onPointerCancel={() => {
        start.current = null;
        setDrag(false);
        setDx(0);
        setDy(0);
      }}
    >
      <article className="relative flex h-full flex-col overflow-hidden rounded-[var(--radius-xl)] bg-white shadow-[var(--shadow-3)]" aria-label={dname(d, lang)}>
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0"><Photo src={data?.src} alt={d.name} className="h-full w-full" priority={top} credit={top ? data?.credit : undefined} creditLink={data?.creditLink} /></div>
          <div className="absolute inset-0 scrim-b" />
          <div className="absolute top-4 left-4 flex flex-wrap gap-1.5">
            {rating === "great" && <span className="badge bg-sage-600/90 text-white backdrop-blur-md">{tr("Great in", "Idéal en")} {MONTHS[lang][month - 1]}</span>}
            {rating === "avoid" && <span className="badge bg-black/50 text-white backdrop-blur-md">{tr("Off-season in", "Hors saison en")} {MONTHS[lang][month - 1]}</span>}
          </div>
          {/* Verdict stamps fade in with the drag */}
          <span className="display absolute top-8 left-6 -rotate-12 rounded-xl border-[3px] border-sage-300 px-3 py-1 text-[30px] font-semibold text-sage-100 uppercase" style={{ opacity: yes }}>
            {tr("Yes", "Oui")}
          </span>
          <span className="display absolute top-8 right-6 rotate-12 rounded-xl border-[3px] border-white/80 px-3 py-1 text-[30px] font-semibold text-white uppercase" style={{ opacity: no }}>
            {tr("Nope", "Non")}
          </span>
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <p className="text-[13px] text-white/85">{flag(d.countryCode)} {countryName(d.countryCode, lang)}</p>
            <h3 className="display mt-0.5 text-[30px] leading-[1.05]">{dname(d, lang)}</h3>
            <p className="mt-1.5 text-[14.5px] text-white/90">{tagline(d, lang)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 p-4">
          <span className="badge badge-plain num"><Icon name="plane" size={12} /> {hoursLabel(d.flightHours)}</span>
          <span className="badge badge-plain num">≈ {fmtMoney(Math.round(total / 100) * 100, lang)}</span>
          {visaLevel && <VisaBadge level={visaLevel} lang={lang} />}
          {sig.map((k) => <span key={k} className="badge badge-sage">{SIGNAL_LABEL[k][lang]}</span>)}
        </div>
      </article>
    </div>
  );
}

export function useSwipeLeft() {
  const { s, me } = useStore();
  if (!me) return ALL.length;
  return ALL.filter((d) => !(s.hearts[d.id] ?? []).includes(me.id) && !(s.passes[d.id] ?? []).includes(me.id) && BY_ID[d.id]).length;
}
