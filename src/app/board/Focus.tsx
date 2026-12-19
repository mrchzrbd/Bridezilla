"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useStore } from "@/lib/store";
import { fmtDate, useT } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { AvatarGroup, Segmented, cx } from "@/components/ui";
import { liveCards, type Board, type BoardCard } from "@/lib/boards";
import { PRIO, PRIOS, boardPriorities, eff, focusScore, openBlockers, type EffPrio, type Prio } from "@/lib/priority";
import { FlagGlyph, matches, useSetPrio, whyText, type CardFilter } from "./Kanban";
import { usePlanner } from "./usePlanner";

type Item = { b: Board; c: BoardCard; e: EffPrio };

/** Every open card of a set of boards, with its live priority. */
export function useOpenItems(boards: Board[], filter?: CardFilter): Item[] {
  return useMemo(() => {
    const out: Item[] = [];
    for (const b of boards) {
      const prio = boardPriorities(b);
      const doneLists = new Set(b.lists.filter((l) => l.done).map((l) => l.id));
      for (const c of liveCards(b)) {
        if (c.complete || doneLists.has(c.listId)) continue;
        if (filter && !matches(c, filter, prio, b)) continue;
        out.push({ b, c, e: eff(prio, c.id) });
      }
    }
    return out.sort((x, y) => focusScore(y.e, y.c) - focusScore(x.e, x.c));
  }, [boards, filter]);
}

const LANE_HINT: Record<Prio, [string, string]> = {
  4: ["Drop everything", "On lâche tout"],
  3: ["Next up", "Juste après"],
  2: ["Soon", "Bientôt"],
  1: ["Someday", "Un jour"],
  0: ["Not sorted yet", "Pas encore trié"],
};

/* ------------------------------------------------------------------ */
/*  "Do these first": the top three, for the board view and Focus      */
/* ------------------------------------------------------------------ */
export function TopThree({ boards, onOpen, dark }: { boards: Board[]; onOpen: (b: Board, c: BoardCard) => void; dark?: boolean }) {
  const { tr, lang } = useT();
  const { patchCard } = usePlanner();
  const items = useOpenItems(boards).filter((x) => x.e.p > 0 || x.c.due).slice(0, 3);
  if (!items.length) return null;
  return (
    <div className="px-4 pb-4 md:px-6">
      <div className={cx("scroll-x flex items-stretch gap-2 rounded-[var(--radius-md)] p-2 backdrop-blur-md md:flex-wrap", dark ? "bg-black/20" : "bg-white/55 shadow-[var(--shadow-1)]")}>
        <div className={cx("hidden items-center gap-2 px-2 sm:flex", dark && "text-white")}>
          <Icon name="sparkle" size={18} />
          <span className="text-[14.5px] leading-tight font-semibold">
            {tr("Do these", "À faire")}
            <br />
            {tr("first", "d'abord")}
          </span>
        </div>
        {items.map(({ b, c, e }, i) => {
          const why = whyText(e, tr);
          return (
            <div
              key={c.id}
              className="group flex w-[78vw] max-w-[300px] shrink-0 items-center md:w-auto md:max-w-none md:min-w-[220px] md:flex-1 md:shrink gap-2.5 rounded-[var(--radius-sm)] bg-white px-2.5 py-2 text-ink shadow-[0_1px_1px_rgb(30_34_25/0.08)]"
              style={{ animation: `fade-up 320ms ${i * 60}ms both`, borderLeft: `4px solid ${PRIO[e.p].solid}` }}
            >
              <button
                aria-label={tr("Mark as done", "Marquer comme fait")}
                onClick={() => patchCard(b.id, c.id, { complete: true })}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-[1.6px] border-ink-3/50 text-transparent transition-colors hover:border-sage-600 hover:bg-sage-600 hover:text-white"
              >
                <Icon name="check" size={14} />
              </button>
              <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(b, c)}>
                <span className="block truncate text-[15px] font-semibold">{c.title}</span>
                <span className="flex items-center gap-1 truncate text-[13px] text-ink-3">
                  <FlagGlyph p={e.p} />
                  {lang === "fr" ? PRIO[e.p].fr : PRIO[e.p].en}
                  {why ? ` · ${why}` : c.due ? ` · ${fmtDate(c.due, lang, { day: "numeric", month: "short" })}` : ""}
                  {boards.length > 1 ? ` · ${b.emoji}` : ""}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Priorities view: one lane per priority, drag between them          */
/* ------------------------------------------------------------------ */
export function FocusView({ boards, board, filter, onOpen }: { boards: Board[]; board: Board; filter: CardFilter; onOpen: (b: Board, c: BoardCard) => void }) {
  const { tr, lang } = useT();
  const [scope, setScope] = useState<"board" | "all">("board");
  const shown = scope === "all" ? boards : [board];
  const items = useOpenItems(shown, filter);
  const [drag, setDrag] = useState<Item | null>(null);
  const setPrio = useSetPrio();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  return (
    <div className="px-4 pb-8 md:px-6">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Segmented<"board" | "all">
          size="sm"
          label={tr("Which boards", "Quels tableaux")}
          value={scope}
          onChange={setScope}
          options={[
            { value: "board", label: `${board.emoji} ${tr("This board", "Ce tableau")}` },
            { value: "all", label: tr(`All boards (${boards.length})`, `Tous (${boards.length})`) },
          ]}
        />
        <p className="rounded-full bg-white/80 px-3 py-1 text-[14px] text-ink-2 backdrop-blur-sm">
          {tr("Drag a card to another lane to change its priority. Cards climb by themselves as their date gets close.", "Glissez une carte dans une autre colonne pour changer sa priorité. Les cartes montent toutes seules quand leur date approche.")}
        </p>
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={(e) => setDrag(items.find((x) => x.c.id === e.active.id) ?? null)}
        onDragCancel={() => setDrag(null)}
        onDragEnd={(e: DragEndEvent) => {
          setDrag(null);
          const it = items.find((x) => x.c.id === e.active.id);
          const to = e.over?.id ? (Number(String(e.over.id).slice(5)) as Prio) : null;
          if (!it || to == null || to === it.e.p) return;
          setPrio(it.b, it.c, to);
        }}
      >
        <div className="scroll-x flex items-start gap-3 pb-4">
          {PRIOS.map((p) => (
            <Lane key={p} p={p} items={items.filter((x) => x.e.p === p)} onOpen={onOpen} multi={shown.length > 1} lang={lang} />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>{drag ? <FocusCard it={drag} lifted multi={shown.length > 1} /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}

function Lane({ p, items, onOpen, multi, lang }: { p: Prio; items: Item[]; onOpen: (b: Board, c: BoardCard) => void; multi: boolean; lang: "en" | "fr" }) {
  const { setNodeRef, isOver } = useDroppable({ id: `prio:${p}` });
  const P = PRIO[p];
  return (
    <section
      ref={setNodeRef}
      aria-label={lang === "fr" ? P.fr : P.en}
      className={cx("flex max-h-[calc(100svh-260px)] min-h-[min(56svh,480px)] w-[272px] shrink-0 flex-col rounded-[var(--radius-md)] bg-ivory/92 text-ink backdrop-blur-sm transition-[box-shadow,background-color]", isOver && "bg-white")}
      style={{ boxShadow: isOver ? `0 0 0 2px ${P.solid}` : undefined }}
    >
      <header className="flex items-center gap-2 rounded-t-[var(--radius-md)] px-3 pt-3 pb-2" style={{ borderTop: `4px solid ${P.solid}` }}>
        <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: P.solid }}>
          <FlagGlyph p={p} white size={14} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15.5px] leading-tight font-semibold">{lang === "fr" ? P.fr : P.en}</p>
          <p className="text-[13px] text-ink-3">{lang === "fr" ? LANE_HINT[p][1] : LANE_HINT[p][0]}</p>
        </div>
        <span className="num text-[14px] font-semibold text-ink-3">{items.length}</span>
      </header>
      <div className="flex min-h-16 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {items.map((it) => (
          <DragItem key={it.c.id} it={it} onOpen={() => onOpen(it.b, it.c)} multi={multi} />
        ))}
        {!items.length && <p className="rounded-[var(--radius-sm)] border border-dashed border-line px-3 py-4 text-center text-[13.5px] text-ink-3">{lang === "fr" ? "Déposez une carte ici" : "Drop a card here"}</p>}
      </div>
    </section>
  );
}

function DragItem({ it, onOpen, multi }: { it: Item; onOpen: () => void; multi: boolean }) {
  const d = useDraggable({ id: it.c.id });
  return (
    <div ref={d.setNodeRef} {...d.attributes} {...d.listeners} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter") onOpen(); d.listeners?.onKeyDown?.(e); }} className={cx("rounded-[var(--radius-sm)] outline-offset-2", d.isDragging && "opacity-35")}>
      <FocusCard it={it} multi={multi} />
    </div>
  );
}

function FocusCard({ it, lifted, multi }: { it: Item; lifted?: boolean; multi: boolean }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const { b, c, e } = it;
  const list = b.lists.find((l) => l.id === c.listId);
  const why = whyText(e, tr);
  const waiting = openBlockers(b, c);
  const people = c.members.map((id) => s.travellers.find((t) => t.id === id)).filter(Boolean);
  return (
    <article
      className={cx("cursor-pointer rounded-[var(--radius-sm)] bg-white px-3 py-2.5 shadow-[0_1px_1px_rgb(30_34_25/0.08),0_0_0_1px_rgb(30_34_25/0.05)] hover:shadow-[0_1px_1px_rgb(30_34_25/0.08),0_0_0_2px_var(--color-sage-300)]", lifted && "rotate-[2.5deg] shadow-[var(--shadow-3)]")}
    >
      <p className="text-[13px] text-ink-3">
        {multi ? `${b.emoji} ${b.name} · ` : ""}
        {list?.name}
      </p>
      <p className="mt-0.5 text-[15.5px] leading-snug">{c.title}</p>
      {(why || c.due || waiting.length > 0 || people.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px]">
          {why && (
            <span className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-semibold" style={{ background: PRIO[e.p].bg, color: PRIO[e.p].fg }} title={tr(`You set: ${PRIO[e.set].en}`, `Vous aviez mis : ${PRIO[e.set].fr}`)}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
              {why}
            </span>
          )}
          {!why && c.due && (
            <span className="inline-flex items-center gap-1 text-ink-3">
              <Icon name="clock" size={13} />
              {fmtDate(c.due, lang, { day: "numeric", month: "short" })}
            </span>
          )}
          {waiting.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-[4px] bg-linen px-1.5 py-0.5 font-medium text-ink-2">
              <Icon name="lock" size={12} />
              {tr("Waiting", "En attente")}
            </span>
          )}
          <span className="flex-1" />
          {people.length > 0 && <AvatarGroup size={20} people={people.map((t) => ({ name: t!.name, tone: t!.id === s.travellers[0]?.id ? "clay" : "sage" }))} />}
        </div>
      )}
    </article>
  );
}
