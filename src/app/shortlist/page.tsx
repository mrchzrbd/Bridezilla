"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { MONTHS, fmtDate, fmtMoney, useT } from "@/lib/i18n";
import { estimateTotal, hoursLabel, monthRating, tagline, timeDiffLabel, dname } from "@/lib/logic";
import { flag } from "@/lib/countries";
import { Icon } from "@/components/Icon";
import { AvatarGroup, Confetti, Confirm, Empty, Photo, SectionHead, Tabs, Tip, cx } from "@/components/ui";
import { DestinationCard, usePhoto } from "@/components/DestinationCard";
import { VisaBadge, useCoupleVisa } from "@/components/Visa";
import { Swipe } from "./Swipe";
import { Games } from "./games/Games";

type Tab = "swipe" | "games" | "hearts" | "rank" | "compare" | "decide";

export default function Page() {
  return (
    <Suspense>
      <Shortlist />
    </Suspense>
  );
}

function Shortlist() {
  const { s } = useStore();
  const { tr } = useT();
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTabState] = useState<Tab>(() => {
    const t = (sp.get("tab") as Tab) || (s.shortlist.length ? "rank" : "swipe");
    return t === "compare" ? "decide" : t;
  });
  const setTab = (t: Tab) => {
    setTabState(t);
    router.replace(`/shortlist?tab=${t}`, { scroll: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const hearted = Object.keys(s.hearts).filter((id) => BY_ID[id]);

  return (
    <div>
      <header className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="display text-[34px] leading-tight md:text-[44px]">{tr("Together", "À deux")}</h1>
        <span className="text-[16px] text-ink-3">{tr("swipe · play · match · rank · decide", "swiper · jouer · matcher · classer · décider")}</span>
      </header>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "swipe", label: tr("Swipe", "Swiper") },
          { value: "games", label: tr("Games", "Jeux") },
          { value: "hearts", label: tr("Matches", "Matchs"), count: hearted.length },
          { value: "rank", label: tr("Rank", "Classer"), count: s.shortlist.length },
          { value: "decide", label: tr("Compare & decide", "Comparer et décider") },
        ]}
      />
      <div key={tab} className="pt-6" style={{ animation: "fade-up 260ms both" }}>
        {tab === "swipe" && <Swipe onSeeMatches={() => setTab("hearts")} />}
        {tab === "games" && <Games onSwipe={() => setTab("swipe")} />}
        {tab === "hearts" && <Hearts ids={hearted} />}
        {tab === "rank" && <Rank onCompare={() => setTab("decide")} />}
        {(tab === "decide" || tab === "compare") && (
          <div className="flex flex-col gap-12">
            <Compare />
            <Decide />
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function Hearts({ ids }: { ids: string[] }) {
  const { s, me, partner, update, toast } = useStore();
  const { tr } = useT();
  const [who, setWho] = useState<"all" | "both" | "mine" | "theirs">("all");
  const filtered = ids.filter((id) => {
    const h = s.hearts[id] ?? [];
    if (who === "both") return h.length >= 2;
    if (who === "mine") return me && h.includes(me.id);
    if (who === "theirs") return partner && h.includes(partner.id);
    return true;
  });
  const visa = useCoupleVisa(filtered.map((id) => BY_ID[id]));
  if (!ids.length)
    return (
      <Empty
        icon="heart"
        title={tr("No hearts yet", "Pas encore de cœurs")}
        body={tr("Browse Discover and tap the heart on anything you'd happily wake up in.", "Parcourez Découvrir et mettez un cœur partout où vous aimeriez vous réveiller.")}
        action={<Link href="/discover" className="btn btn-primary">{tr("Start discovering", "Commencer à découvrir")}</Link>}
      />
    );
  const both = ids.filter((id) => (s.hearts[id] ?? []).length >= 2).length;
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(
          [
            ["all", tr("All", "Tous")],
            ["both", tr(`Matches (${both})`, `Matchs (${both})`)],
            ["mine", tr("Mine", "Les miens")],
            ["theirs", partner ? partner.name : tr("Partner", "Partenaire")],
          ] as const
        ).map(([v, l]) => (
          <button key={v} className="chip" aria-pressed={who === v} onClick={() => setWho(v)}>{l}</button>
        ))}
        <div className="flex-1" />
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => {
            const add = filtered.filter((id) => !s.shortlist.includes(id));
            update((p) => ({ ...p, shortlist: [...p.shortlist, ...add] }), { en: `shortlisted ${add.length} places`, fr: `a sélectionné ${add.length} destinations` });
            toast({ text: tr(`${add.length} added to the shortlist`, `${add.length} ajoutées à la sélection`), tone: "success" });
          }}
          disabled={!filtered.some((id) => !s.shortlist.includes(id))}
        >
          <Icon name="plus" size={17} /> {tr("Shortlist all shown", "Tout sélectionner")}
        </button>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((id) => (
          <DestinationCard key={id} d={BY_ID[id]} visa={visa.get(BY_ID[id])} />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
function useMyRanking() {
  const { s, me } = useStore();
  const mine = me ? (s.rankings[me.id] ?? []) : [];
  // keep ranked ones in order, then unranked in shortlist order
  const ordered = [...mine.filter((id) => s.shortlist.includes(id)), ...s.shortlist.filter((id) => !mine.includes(id))];
  return { ordered, ranked: mine.length > 0 };
}

function Rank({ onCompare }: { onCompare: () => void }) {
  const { s, me, partner, update } = useStore();
  const { tr } = useT();
  const { ordered, ranked } = useMyRanking();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const vetoes = me ? (s.vetoes[me.id] ?? []) : [];
  const partnerDone = partner ? (s.rankings[partner.id] ?? []).length > 0 : false;

  const save = (list: string[]) => me && update((p) => ({ ...p, rankings: { ...p.rankings, [me.id]: list } }), ranked ? undefined : { en: "ranked the shortlist", fr: "a classé la sélection" });
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    save(arrayMove(ordered, ordered.indexOf(String(e.active.id)), ordered.indexOf(String(e.over.id))));
  };
  const move = (id: string, dir: -1 | 1) => {
    const i = ordered.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= ordered.length) return;
    save(arrayMove(ordered, i, j));
  };
  const remove = (id: string) => update((p) => ({ ...p, shortlist: p.shortlist.filter((x) => x !== id) }));
  const veto = (id: string) => me && update((p) => ({ ...p, vetoes: { ...p.vetoes, [me.id]: vetoes.includes(id) ? vetoes.filter((x) => x !== id) : [...vetoes, id] } }));

  if (!s.shortlist.length)
    return (
      <Empty
        icon="list"
        title={tr("The shortlist is empty", "La sélection est vide")}
        body={tr("Add places from their page, or shortlist your hearts in one go.", "Ajoutez des destinations depuis leur fiche, ou sélectionnez vos cœurs d'un coup.")}
        action={<Link href="/shortlist?tab=hearts" className="btn btn-primary">{tr("See our hearts", "Voir nos cœurs")}</Link>}
      />
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <p className="mb-3 text-[15.5px] text-ink-3">
          {tr("Drag to order from favourite to least favourite. Only you see your order until you both have ranked.", "Glissez du préféré au moins préféré. Vous seul voyez votre ordre jusqu'à ce que vous ayez tous les deux classé.")}
        </p>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={ordered} strategy={verticalListSortingStrategy}>
            <ol className="space-y-2.5">
              {ordered.map((id, i) => (
                <RankRow key={id} d={BY_ID[id]} index={i} total={ordered.length} vetoed={vetoes.includes(id)} onUp={() => move(id, -1)} onDown={() => move(id, 1)} onRemove={() => remove(id)} onVeto={() => veto(id)} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        {!ranked && (
          <button className="btn btn-primary btn-lg mt-5" onClick={() => save(ordered)}>
            <Icon name="check" /> {tr("This is my order", "Voilà mon ordre")}
          </button>
        )}
      </div>
      <aside className="space-y-4">
        <div className="card p-5">
          <p className="font-semibold">{tr("Ranking status", "Où en est le classement")}</p>
          <ul className="mt-3 space-y-2 text-[15.5px]">
            {s.travellers.map((t) => {
              const done = (s.rankings[t.id] ?? []).length > 0;
              return (
                <li key={t.id} className="flex items-center gap-2">
                  <span className={cx("grid h-5 w-5 place-items-center rounded-full", done ? "bg-sage-600 text-white" : "bg-linen text-ink-3")}>
                    {done ? <Icon name="check" size={14} strokeWidth={3} /> : <Icon name="clock" size={14} />}
                  </span>
                  {t.name} {done ? tr("has ranked", "a classé") : tr("hasn't ranked yet", "n'a pas encore classé")}
                </li>
              );
            })}
          </ul>
          {ranked && partnerDone ? (
            <Link href="/shortlist?tab=decide" className="btn btn-accent mt-4 w-full">{tr("See where you agree", "Voir où vous êtes d'accord")}</Link>
          ) : (
            <p className="mt-4 text-[14.5px] text-ink-3">{tr("The agreement view unlocks once you have both ranked.", "La vue d'accord se débloque quand vous avez classé tous les deux.")}</p>
          )}
        </div>
        <button className="btn btn-secondary w-full" onClick={onCompare}>
          <Icon name="layers" size={16} /> {tr("Compare side by side", "Comparer côte à côte")}
        </button>
      </aside>
    </div>
  );
}

function RankRow({ d, index, total, vetoed, onUp, onDown, onRemove, onVeto }: { d: Destination; index: number; total: number; vetoed: boolean; onUp: () => void; onDown: () => void; onRemove: () => void; onVeto: () => void }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: d.id });
  const { data } = usePhoto(d);
  const hearts = (s.hearts[d.id] ?? []).map((id) => s.travellers.find((t) => t.id === id)).filter(Boolean);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx("card flex items-center gap-3 p-2.5 pr-3", isDragging && "z-10 shadow-[var(--shadow-3)] ring-2 ring-sage-300", vetoed && "opacity-60")}
    >
      <button {...attributes} {...listeners} className="grid h-10 w-7 cursor-grab touch-none place-items-center text-ink-3 active:cursor-grabbing" aria-label={tr(`Drag ${d.name}`, `Déplacer ${d.name}`)}>
        <Icon name="grip" />
      </button>
      <span className="display num w-6 text-center text-[20px] text-ink-3">{index + 1}</span>
      <Photo src={data?.src} alt="" className="h-14 w-20 shrink-0 rounded-[10px]" />
      <div className="min-w-0 flex-1">
        <Link href={`/destinations/${d.id}`} className="block truncate font-semibold hover:underline">
          {flag(d.countryCode)} {dname(d, lang)}
        </Link>
        <p className="truncate text-[14px] text-ink-3">{tagline(d, lang)}</p>
      </div>
      {hearts.length > 0 && (
        <span className="hidden sm:block">
          <AvatarGroup size={22} people={hearts.map((t) => ({ name: t!.name, tone: t!.id === s.travellers[0].id ? "clay" : "sage" }))} />
        </span>
      )}
      <div className="flex items-center">
        <button className="icon-btn h-8 w-8" onClick={onUp} disabled={index === 0} aria-label={tr("Move up", "Monter")}><Icon name="chevronDown" className="rotate-180" size={16} /></button>
        <button className="icon-btn h-8 w-8" onClick={onDown} disabled={index === total - 1} aria-label={tr("Move down", "Descendre")}><Icon name="chevronDown" size={16} /></button>
        <Tip text={vetoed ? tr("Remove my veto", "Retirer mon veto") : tr("Veto: a hard no for me", "Veto : c'est non pour moi")}>
          <button className={cx("icon-btn h-8 w-8", vetoed && "text-brick")} onClick={onVeto} aria-pressed={vetoed} aria-label="Veto"><Icon name="thumbDown" size={16} /></button>
        </Tip>
        <Tip text={tr("Remove from shortlist", "Retirer de la sélection")}>
          <button className="icon-btn h-8 w-8" onClick={onRemove} aria-label={tr("Remove", "Retirer")}><Icon name="close" size={16} /></button>
        </Tip>
      </div>
    </li>
  );
}

/* ------------------------------------------------------------------ */
function Compare() {
  const { s } = useStore();
  const { tr, lang } = useT();
  const { ordered } = useMyRanking();
  const [picked, setPicked] = useState<string[]>(ordered.slice(0, 3));
  const ds = picked.map((id) => BY_ID[id]).filter(Boolean);
  const visa = useCoupleVisa(ds);
  const month = s.trip.start ? Number(s.trip.start.slice(5, 7)) : null;
  if (s.shortlist.length < 2) return <Empty icon="layers" title={tr("Shortlist at least two places", "Sélectionnez au moins deux destinations")} action={<Link href="/discover" className="btn btn-primary">{tr("Discover", "Découvrir")}</Link>} />;
  const rows: { label: string; get: (d: Destination) => React.ReactNode; best?: (d: Destination) => number }[] = [
    { label: tr("Estimated total", "Total estimé"), get: (d) => fmtMoney(Math.round(estimateTotal(d, s.trip.nights, s.trip.level) / 100) * 100, lang), best: (d) => -estimateTotal(d, s.trip.nights, s.trip.level) },
    { label: tr("Travel time", "Trajet"), get: (d) => `${hoursLabel(d.flightHours)}${d.direct ? " · direct" : ""}`, best: (d) => -d.flightHours },
    { label: tr("Jet lag", "Décalage"), get: (d) => timeDiffLabel(d.timeDiff, lang), best: (d) => -Math.abs(d.timeDiff) },
    { label: month ? tr(`Weather in ${MONTHS[lang][month - 1]}`, `Météo en ${MONTHS[lang][month - 1]}`) : tr("Best months", "Meilleurs mois"), get: (d) => (month ? ({ great: tr("Ideal", "Idéal"), fine: tr("Fine", "Correct"), avoid: tr("Off-season", "Hors saison") })[monthRating(d, month)] : d.bestMonths.map((m) => MONTHS[lang][m - 1]).join(", ")), best: (d) => (month ? ({ great: 2, fine: 1, avoid: 0 })[monthRating(d, month)] : 0) },
    { label: tr("Entry", "Entrée"), get: (d) => { const v = visa.get(d); return v ? <VisaBadge level={v.level} lang={lang} /> : "–"; } },
    { label: tr("Romance", "Romantisme"), get: (d) => "♥".repeat(d.vibes.romance ?? 0) || "–", best: (d) => d.vibes.romance ?? 0 },
    { label: tr("Beach", "Plage"), get: (d) => "●".repeat(d.vibes.beach ?? 0) || "–", best: (d) => d.vibes.beach ?? 0 },
    { label: tr("Adventure", "Aventure"), get: (d) => "●".repeat(d.vibes.adventure ?? 0) || "–", best: (d) => d.vibes.adventure ?? 0 },
    { label: tr("Food", "Gastronomie"), get: (d) => "●".repeat(d.vibes.food ?? 0) || "–", best: (d) => d.vibes.food ?? 0 },
    { label: tr("Ideal length", "Durée idéale"), get: (d) => tr(`${d.idealNights[0]}–${d.idealNights[1]} nights`, `${d.idealNights[0]}–${d.idealNights[1]} nuits`) },
    { label: tr("Our notes", "Nos notes"), get: (d) => <span className="text-[14px] text-ink-2">{s.notes[d.id] || "–"}</span> },
  ];
  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        {ordered.map((id) => (
          <button key={id} className="chip" aria-pressed={picked.includes(id)} onClick={() => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]))}>
            {dname(BY_ID[id], lang)}
          </button>
        ))}
        <span className="self-center text-[14px] text-ink-3">{tr("Up to 4", "Jusqu'à 4")}</span>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-[15.5px]">
          <thead>
            <tr>
              <th className="w-[170px]" />
              {ds.map((d) => (
                <th key={d.id} className="p-3 text-left align-bottom">
                  <CompareHead d={d} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const scores = r.best ? ds.map(r.best) : [];
              const top = scores.length ? Math.max(...scores) : null;
              return (
                <tr key={r.label} className="border-t border-line">
                  <th className="p-3 text-left text-[14.5px] font-medium text-ink-3">{r.label}</th>
                  {ds.map((d, i) => (
                    <td key={d.id} className={cx("num p-3", top != null && scores[i] === top && scores.filter((x) => x === top).length < ds.length && "font-semibold text-sage-800")}>
                      {r.get(d)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function CompareHead({ d }: { d: Destination }) {
  const { data } = usePhoto(d);
  const { lang } = useT();
  return (
    <Link href={`/destinations/${d.id}`} className="block">
      <Photo src={data?.src} alt="" className="mb-2 aspect-[3/2] w-full rounded-[10px]" />
      <span className="display text-[17px] leading-tight">{dname(d, lang)}</span>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
function Decide() {
  const { s, me, update, toast } = useStore();
  const { tr, lang } = useT();
  const [confirm, setConfirm] = useState(false);
  const [route, setRoute] = useState<string[]>([]);
  const [fire, setFire] = useState(0);
  const everyone = s.travellers.every((t) => (s.rankings[t.id] ?? []).length > 0);

  const board = useMemo(() => {
    const n = s.shortlist.length;
    return s.shortlist
      .map((id) => {
        const positions = s.travellers.map((t) => {
          const r = s.rankings[t.id] ?? [];
          const i = r.indexOf(id);
          return i === -1 ? n : i + 1;
        });
        const points = positions.reduce((a, p) => a + (n - p + 1), 0);
        const vetoedBy = s.travellers.filter((t) => (s.vetoes[t.id] ?? []).includes(id));
        const spread = Math.max(...positions) - Math.min(...positions);
        return { id, positions, points, vetoedBy, spread };
      })
      .sort((a, b) => (a.vetoedBy.length ? 1 : 0) - (b.vetoedBy.length ? 1 : 0) || b.points - a.points);
  }, [s.shortlist, s.rankings, s.vetoes, s.travellers]);

  if (s.choice.lockedAt) {
    return (
      <div className="bg-grain-sage rounded-[var(--radius-xl)] p-8 text-center text-white md:p-14">
        <p className="eyebrow mb-3 text-white/70">{tr("Decided", "C'est décidé")} · {fmtDate(s.choice.lockedAt, lang)}</p>
        <h2 className="display text-[40px] leading-tight md:text-[56px]">{s.choice.destIds.map((id) => (BY_ID[id] ? dname(BY_ID[id], lang) : "")).join(" + ")}</h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/plan" className="btn btn-lg bg-ivory text-ink hover:bg-white">{tr("Plan every detail", "Tout organiser")} <Icon name="arrowRight" /></Link>
          <button className="btn btn-lg text-white/80 hover:bg-white/10" onClick={() => update((p) => ({ ...p, choice: { destIds: [], lockedAt: null, lockedBy: null } }), { en: "reopened the decision", fr: "a rouvert la décision" })}>
            {tr("Reopen the decision", "Rouvrir la décision")}
          </button>
        </div>
      </div>
    );
  }
  if (!everyone)
    return (
      <Empty
        icon="lock"
        title={tr("Unlocks when you've both ranked", "Se débloque quand vous avez tous les deux classé")}
        body={tr("Rankings stay private so nobody just agrees with the bride. Rank the shortlist, then come back.", "Les classements restent secrets pour que personne ne se contente d'être d'accord avec la mariée. Classez la sélection, puis revenez.")}
        action={<Link href="/shortlist?tab=rank" className="btn btn-primary">{tr("Rank the shortlist", "Classer la sélection")}</Link>}
      />
    );
  const top = board[0];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div>
        <SectionHead title={tr("Where you agree", "Là où vous êtes d'accord")} sub={tr("Combined from both private rankings. Vetoes drop to the bottom.", "Combiné à partir des deux classements secrets. Les vetos descendent en bas.")} />
        <ol className="space-y-2.5">
          {board.map((b, i) => {
            const d = BY_ID[b.id];
            const pick = route.includes(b.id);
            return (
              <li key={b.id} className={cx("card flex items-center gap-4 p-4", i === 0 && !b.vetoedBy.length && "ring-2 ring-sage-400", b.vetoedBy.length > 0 && "opacity-60")}>
                <span className="display num w-8 text-center text-[24px]">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{flag(d.countryCode)} {dname(d, lang)}</p>
                  <p className="mt-0.5 text-[14px] text-ink-3">
                    {s.travellers.map((t, k) => `${t.name}: #${b.positions[k]}`).join(" · ")}
                    {b.vetoedBy.length > 0 && <span className="ml-2 font-semibold text-brick">{tr("Veto from", "Veto de")} {b.vetoedBy.map((t) => t.name).join(", ")}</span>}
                  </p>
                </div>
                {b.spread === 0 && !b.vetoedBy.length && <span className="badge badge-sage">{tr("Same rank", "Même rang")}</span>}
                <button className={cx("chip", pick && "!bg-clay-500 !text-white")} aria-pressed={pick} onClick={() => setRoute((r) => (pick ? r.filter((x) => x !== b.id) : r.length >= 3 ? r : [...r, b.id]))}>
                  {pick ? <Icon name="check" size={16} /> : <Icon name="plus" size={16} />} {tr("Pick", "Choisir")}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="card p-5">
          <p className="eyebrow mb-2">{tr("Your top match", "Votre meilleur accord")}</p>
          <p className="display text-[26px] leading-tight">{dname(BY_ID[top.id], lang)}</p>
          <p className="mt-3 text-[15px] text-ink-3">
            {tr("Pick one place, or two or three for a route (in order). Then lock it in to start planning.", "Choisissez une destination, ou deux ou trois pour un itinéraire (dans l'ordre). Puis validez pour commencer à organiser.")}
          </p>
          <button className="btn btn-accent btn-lg mt-4 w-full" onClick={() => { if (!route.length) setRoute([top.id]); setConfirm(true); }}>
            <Icon name="lock" /> {route.length ? tr(`Lock in ${route.map((id) => dname(BY_ID[id], lang)).join(" + ")}`, `Valider ${route.map((id) => dname(BY_ID[id], lang)).join(" + ")}`) : tr(`Lock in ${dname(BY_ID[top.id], lang)}`, `Valider ${dname(BY_ID[top.id], lang)}`)}
          </button>
        </div>
      </aside>
      <Confetti fire={fire} />
      <Confirm
        open={confirm}
        onClose={() => setConfirm(false)}
        title={tr("Lock in the honeymoon?", "On valide la lune de miel ?")}
        body={tr("The trip board will be set up for this choice. You can reopen the decision later if you change your minds.", "Le tableau du voyage sera préparé pour ce choix. Vous pourrez rouvrir la décision si vous changez d'avis.")}
        confirmLabel={tr("Yes, this is it", "Oui, c'est ça")}
        cancelLabel={tr("Not yet", "Pas encore")}
        onConfirm={() => {
          const ids = route.length ? route : [top.id];
          update((p) => ({ ...p, choice: { destIds: ids, lockedAt: new Date().toISOString(), lockedBy: me?.id ?? null } }), { en: `locked in ${ids.map((id) => dname(BY_ID[id], lang)).join(" + ")}`, fr: `a validé ${ids.map((id) => dname(BY_ID[id], lang)).join(" + ")}` });
          setFire(Date.now());
          toast({ text: tr("It's official. Time to plan!", "C'est officiel. Place à l'organisation !"), tone: "success" });
        }}
      />
    </div>
  );
}
