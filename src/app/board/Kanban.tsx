"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useStore } from "@/lib/store";
import { fmtDate, fmtMoney, useT } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { AvatarGroup, Confetti, MenuItem, Photo, Popover, cx } from "@/components/ui";
import { PRIO, PRIOS, boardPriorities, dueBoost, eff, listSort, openBlockers, sortCards, type EffPrio, type ListSort, type Prio } from "@/lib/priority";
import { parseQuickAdd } from "@/lib/quickadd";
import { usePhoto } from "@/components/DestinationCard";
import { BY_ID } from "@/data/destinations";
import { LABEL_HEX, dueState, liveCards, liveLists, type Board, type BoardCard, type BoardList } from "@/lib/boards";
import { usePlanner } from "./usePlanner";

export interface CardFilter {
  q: string;
  labels: string[];
  members: string[];
  due: "any" | "late" | "week" | "none";
  prio: Prio[];
  waiting?: boolean;
}
export const NO_FILTER: CardFilter = { q: "", labels: [], members: [], due: "any", prio: [] };

export function matches(c: BoardCard, f: CardFilter, prio?: Map<string, EffPrio>, board?: Board) {
  if (f.prio?.length) {
    const p = prio ? eff(prio, c.id).p : (Math.max(c.priority ?? 0, c.autoPrio === false ? 0 : dueBoost(c)) as Prio);
    if (!f.prio.includes(p)) return false;
  }
  if (f.waiting && board && !openBlockers(board, c).length) return false;
  if (f.q && !(c.title + " " + (c.desc ?? "")).toLowerCase().includes(f.q.toLowerCase())) return false;
  if (f.labels.length && !f.labels.some((l) => c.labels.includes(l))) return false;
  if (f.members.length && !f.members.some((m) => c.members.includes(m))) return false;
  const d = dueState(c);
  if (f.due === "late" && d !== "late") return false;
  if (f.due === "week" && d !== "soon" && d !== "late") return false;
  if (f.due === "none" && c.due) return false;
  return true;
}

/** Words for why a card sits higher than you set it. */
export function whyText(e: EffPrio, tr: (en: string, fr: string) => string) {
  if (!e.why) return null;
  if (e.why.kind === "blocks") return tr(`“${e.why.title}” is waiting on it`, `« ${e.why.title} » attend celle-ci`);
  const d = e.why.days;
  if (d < 0) return tr(`${-d} day${d === -1 ? "" : "s"} late`, `${-d} jour${d === -1 ? "" : "s"} de retard`);
  if (d === 0) return tr("Due today", "Pour aujourd'hui");
  if (d === 1) return tr("Due tomorrow", "Pour demain");
  return tr(`Due in ${d} days`, `Dans ${d} jours`);
}

/** Keyboard shortcuts while the pointer is over a card. */
export const SHORTCUTS: { keys: string; en: string; fr: string }[] = [
  { keys: "1", en: "Urgent", fr: "Urgent" },
  { keys: "2", en: "High priority", fr: "Priorité haute" },
  { keys: "3", en: "Medium priority", fr: "Priorité moyenne" },
  { keys: "4", en: "Low priority", fr: "Priorité basse" },
  { keys: "0", en: "No priority", fr: "Sans priorité" },
  { keys: "C", en: "Done / not done", fr: "Fait / pas fait" },
  { keys: "M", en: "Assign me", fr: "M'assigner" },
  { keys: "D", en: "Duplicate", fr: "Dupliquer" },
  { keys: "Enter", en: "Open the card", fr: "Ouvrir la carte" },
];

/** Set a priority and, if the calendar (or a waiting card) keeps it higher, say so with a way out. */
export function useSetPrio() {
  const { patchCard } = usePlanner();
  const { update, toast } = useStore();
  const { tr, lang } = useT();
  const L = (p: Prio) => (lang === "fr" ? PRIO[p].fr : PRIO[p].en);
  return (board: Board, card: BoardCard, p: Prio, apply?: () => void) => {
    const e = eff(boardPriorities(board), card.id);
    const boost = card.autoPrio === false ? 0 : dueBoost(card);
    const blocksHigher = e.why?.kind === "blocks" ? e.p : 0;
    const stays = Math.max(boost, blocksHigher) as Prio;
    if (apply) apply();
    else patchCard(board.id, card.id, { priority: p });
    if (p !== (card.priority ?? 0)) update((s) => s, { en: `set “${card.title}” to ${PRIO[p].en}`, fr: `a mis « ${card.title} » en ${PRIO[p].fr.toLowerCase()}` });
    if (stays > p) {
      const why = whyText(e, tr) ?? "";
      toast({
        text: tr(`Still shows as ${L(stays)}: ${why.toLowerCase()}`, `Reste en ${L(stays).toLowerCase()} : ${why.toLowerCase()}`),
        action: boost > p ? { label: tr("Keep it at " + L(p), "Garder en " + L(p).toLowerCase()), run: () => patchCard(board.id, card.id, { priority: p, autoPrio: false }) } : undefined,
      });
    }
  };
}

export function Kanban({ board, filter, onOpen }: { board: Board; filter: CardFilter; onOpen: (c: BoardCard) => void }) {
  const { moveCard, addList, patchCard, duplicateCard, meId } = usePlanner();
  const { update, toast } = useStore();
  const { tr } = useT();
  const [dragging, setDragging] = useState<BoardCard | null>(null);
  const [party, setParty] = useState(0);
  const hovered = useRef<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const lists = liveLists(board);
  const prio = useMemo(() => boardPriorities(board), [board]);
  
  const set = useSetPrio();
  const setPrio = (card: BoardCard, p: Prio, apply?: () => void) => set(board, card, p, apply);

  // keyboard: 1–4/0 priority, C complete, M me, D duplicate
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
      const id = hovered.current;
      const card = id ? board.cards.find((c) => c.id === id) : null;
      if (!card) return;
      const k = e.key.toLowerCase();
      const map: Record<string, Prio> = { "1": 4, "2": 3, "3": 2, "4": 1, "0": 0 };
      if (k in map) setPrio(card, map[k]);
      else if (k === "c") patchCard(board.id, card.id, { complete: !card.complete });
      else if (k === "m" && meId) patchCard(board.id, card.id, { members: card.members.includes(meId) ? card.members.filter((m) => m !== meId) : [...card.members, meId] });
      else if (k === "d") {
        duplicateCard(board.id, card.id);
        toast({ text: tr("Card duplicated", "Carte dupliquée"), tone: "success" });
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const onStart = (e: DragStartEvent) => setDragging(board.cards.find((c) => c.id === e.active.id) ?? null);
  const onEnd = (e: DragEndEvent) => {
    setDragging(null);
    const over = e.over?.id ? String(e.over.id) : null;
    if (!over) return;
    const cardId = String(e.active.id);
    const card = board.cards.find((c) => c.id === cardId);
    if (!card) return;
    let listId: string;
    let before: string | null = null;
    if (over.startsWith("list:")) listId = over.slice(5);
    else {
      const target = board.cards.find((c) => c.id === over.slice(5));
      if (!target || target.id === cardId) return;
      listId = target.listId;
      before = target.id;
    }
    const list = lists.find((l) => l.id === listId);
    const sort = list ? listSort(list) : "manual";
    const sameList = card.listId === listId;

    // In a list sorted by priority, where you drop a card IS its priority.
    let newPrio: Prio | null = null;
    if (sort === "priority" && !list?.done) {
      if (before) newPrio = eff(prio, before).p;
      else {
        const others = sortCards(liveCards(board, listId).filter((c) => c.id !== cardId), "priority", prio);
        if (others.length) newPrio = Math.min(eff(prio, others[others.length - 1].id).p, eff(prio, cardId).p) as Prio;
      }
    }
    if (sameList && !before && newPrio === null) return;
    if (sameList && sort === "due") {
      toast({ text: tr("This list sorts itself by date. Change it in the list's ⋯ menu.", "Cette liste se trie par date. Changez-le dans le menu ⋯ de la liste.") });
      return;
    }
    const changed = newPrio !== null && newPrio !== eff(prio, cardId).p;
    const move = () => moveCard(board.id, cardId, listId, before, changed && newPrio !== null ? { priority: newPrio } : {});
    let landed = false;
    if (changed && newPrio !== null) setPrio(card, newPrio, () => (landed = move()));
    else landed = move();
    if (landed) {
      setParty((n) => n + 1);
      const name = list?.name ?? "";
      update((p) => p, { en: `moved “${card.title}” to ${name}`, fr: `a déplacé « ${card.title} » dans ${name}` });
    }
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setDragging(null)}>
      <div className="scroll-x flex items-start gap-3 px-4 pb-6 md:px-6">
        {lists.map((l) => (
          <Column key={l.id} board={board} list={l} filter={filter} prio={prio} onOpen={onOpen} onHover={(id) => (hovered.current = id)} onPrio={setPrio} />
        ))}
        <AddList onAdd={(name) => addList(board.id, name)} label={tr("Add a list", "Ajouter une liste")} />
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
        {dragging ? <CardTile board={board} card={dragging} e={eff(prio, dragging.id)} lifted /> : null}
      </DragOverlay>
      <Confetti fire={party} />
    </DndContext>
  );
}

/** Cards glide to their new place when the order changes (FLIP). Climbing cards glow briefly. */
function useFlip(ref: React.RefObject<HTMLDivElement | null>) {
  const prev = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();
    const rank = new Map<string, number>();
    const prevRank = new Map([...prev.current.entries()].sort((a, b) => a[1] - b[1]).map(([k], i) => [k, i]));
    el.querySelectorAll<HTMLElement>(":scope > [data-flip]").forEach((n, i) => {
      const id = n.dataset.flip!;
      next.set(id, n.offsetTop);
      rank.set(id, i);
      const was = prev.current.get(id);
      if (was == null || reduce) return;
      const dy = was - n.offsetTop;
      if (Math.abs(dy) < 2) return;
      n.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      const climbed = (prevRank.get(id) ?? i) > i && dy > 0 && !n.dataset.dragging;
      if (climbed) {
        const tile = n.querySelector("article");
        tile?.animate(
          [{ boxShadow: "0 0 0 3px rgb(194 100 60 / 0.55)" }, { boxShadow: "0 0 0 3px rgb(194 100 60 / 0)" }],
          { duration: 1100, easing: "ease-out" },
        );
      }
    });
    prev.current = next;
  });
}

function Column({
  board,
  list,
  filter,
  prio,
  onOpen,
  onHover,
  onPrio,
}: {
  board: Board;
  list: BoardList;
  filter: CardFilter;
  prio: Map<string, EffPrio>;
  onOpen: (c: BoardCard) => void;
  onHover: (id: string | null) => void;
  onPrio: (c: BoardCard, p: Prio) => void;
}) {
  const { addCard, patchList } = usePlanner();
  const { s } = useStore();
  const { tr, lang } = useT();
  const { setNodeRef, isOver } = useDroppable({ id: `list:${list.id}` });
  const sort = listSort(list);
  const all = sortCards(liveCards(board, list.id), sort, prio);
  const cards = all.filter((c) => matches(c, filter, prio, board));
  const [renaming, setRenaming] = useState(false);
  const total = all.reduce((a, c) => a + (c.cost ?? 0), 0);
  const body = useRef<HTMLDivElement>(null);
  useFlip(body);
  const over = list.limit ? all.length > list.limit : false;
  const urgent = all.filter((c) => eff(prio, c.id).p === 4 && !c.complete).length;
  const sortName: Record<ListSort, [string, string]> = {
    priority: ["Smart: by priority", "Auto : par priorité"],
    due: ["By date", "Par date"],
    manual: ["My own order", "Mon ordre à moi"],
  };

  if (list.collapsed)
    return (
      <section
        ref={setNodeRef}
        aria-label={list.name}
        className={cx("flex max-h-[calc(100svh-230px)] w-11 shrink-0 cursor-pointer flex-col items-center gap-2 rounded-[var(--radius-md)] bg-ivory/80 py-3 text-ink backdrop-blur-sm hover:bg-ivory", isOver && "bg-sage-50 shadow-[0_0_0_2px_var(--color-sage-500)]")}
        onClick={() => patchList(board.id, list.id, { collapsed: false })}
        title={tr("Expand", "Déplier")}
      >
        <span className="num grid h-6 min-w-6 place-items-center rounded-full bg-ink/8 px-1 text-[13px] font-semibold">{all.length}</span>
        {urgent > 0 && <span className="h-2 w-2 rounded-full" style={{ background: PRIO[4].solid }} />}
        <span className="text-[15px] font-semibold whitespace-nowrap [writing-mode:vertical-rl]">{list.name}</span>
      </section>
    );

  return (
    <section
      ref={setNodeRef}
      aria-label={list.name}
      className={cx(
        "flex max-h-[calc(100svh-230px)] w-[284px] shrink-0 flex-col rounded-[var(--radius-md)] bg-ivory/92 text-ink shadow-[0_1px_0_rgb(30_34_25/0.08)] backdrop-blur-sm transition-[background-color,box-shadow] duration-150",
        isOver && "bg-sage-50 shadow-[0_0_0_2px_var(--color-sage-500)]",
        over && !isOver && "shadow-[0_0_0_2px_var(--color-brick)]",
      )}
    >
      <header className="flex items-center gap-1.5 px-3 pt-2.5 pb-1">
        {list.done && <Icon name="check" size={16} className="text-sage-600" />}
        {renaming ? (
          <input
            autoFocus
            defaultValue={list.name}
            className="field h-8 flex-1 px-2 text-[15.5px] font-semibold"
            onBlur={(e) => {
              if (e.target.value.trim()) patchList(board.id, list.id, { name: e.target.value.trim() });
              setRenaming(false);
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
        ) : (
          <button className="min-w-0 flex-1 truncate text-left text-[15.5px] font-semibold" onClick={() => setRenaming(true)}>
            {list.name}
          </button>
        )}
        <span className={cx("num text-[13.5px]", over ? "font-semibold text-brick" : "text-ink-3")} title={list.limit ? tr(`Limit: ${list.limit}`, `Limite : ${list.limit}`) : undefined}>
          {cards.length !== all.length ? `${cards.length}/${all.length}` : all.length}
          {list.limit ? ` / ${list.limit}` : ""}
        </span>
        <Popover
          align="end"
          width={250}
          label={list.name}
          trigger={({ toggle, open }) => (
            <button className="icon-btn h-7 w-7" onClick={toggle} aria-expanded={open} aria-label={tr("List actions", "Actions de la liste")}>
              <Icon name="dots" size={16} />
            </button>
          )}
        >
          {(close) => (
            <>
              <p className="eyebrow px-2.5 pt-1.5 pb-1">{tr("Order cards", "Ordre des cartes")}</p>
              {(["priority", "due", "manual"] as ListSort[]).map((k) => (
                <MenuItem key={k} icon={sort === k ? "check" : undefined} onClick={() => { patchList(board.id, list.id, { sort: k }); close(); }}>
                  <span className={cx(sort !== k && "pl-[26px]")}>{lang === "fr" ? sortName[k][1] : sortName[k][0]}</span>
                </MenuItem>
              ))}
              <div className="my-1 border-t border-line" />
              <MenuItem icon="edit" onClick={() => { setRenaming(true); close(); }}>{tr("Rename", "Renommer")}</MenuItem>
              <MenuItem icon="layers" onClick={() => { patchList(board.id, list.id, { collapsed: true }); close(); }}>{tr("Fold this list", "Replier la liste")}</MenuItem>
              <div className="flex items-center gap-2 px-2.5 py-1.5 text-[15px]">
                <Icon name="alert" size={17} className="text-ink-3" />
                <span className="flex-1">{tr("Max cards", "Cartes max")}</span>
                <input
                  type="number"
                  min={0}
                  defaultValue={list.limit ?? ""}
                  placeholder="∞"
                  aria-label={tr("Most cards in this list", "Nombre max de cartes")}
                  className="field h-8 w-16 px-2 text-[14.5px]"
                  onBlur={(e) => patchList(board.id, list.id, { limit: Number(e.target.value) > 0 ? Number(e.target.value) : undefined })}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                />
              </div>
              <MenuItem icon="check" onClick={() => { patchList(board.id, list.id, { done: !list.done }); close(); }}>
                {list.done ? tr("Not a “done” list", "Pas une liste « fait »") : tr("Mark as the “done” list", "En faire la liste « fait »")}
              </MenuItem>
              <MenuItem icon="trash" danger onClick={() => { patchList(board.id, list.id, { deleted: true }); close(); }}>{tr("Delete list", "Supprimer la liste")}</MenuItem>
            </>
          )}
        </Popover>
      </header>
      <div className="flex items-center gap-2 px-3 pb-1.5 text-[13px] font-semibold text-ink-3">
        {sort !== "manual" && (
          <span className="inline-flex items-center gap-1" title={lang === "fr" ? sortName[sort][1] : sortName[sort][0]}>
            <Icon name={sort === "priority" ? "sliders" : "calendar"} size={13} />
            {sort === "priority" ? tr("Auto-sorted", "Tri auto") : tr("By date", "Par date")}
          </span>
        )}
        {total > 0 && <span className="num">{fmtMoney(total, lang)}</span>}
        {over && <span className="text-brick">{tr("Too many at once", "Trop à la fois")}</span>}
      </div>
      <div ref={body} className="relative flex min-h-10 flex-col gap-2 overflow-y-auto px-2 pb-1">
        {cards.map((c) => (
          <DraggableCard key={c.id} board={board} card={c} e={eff(prio, c.id)} onOpen={() => onOpen(c)} onHover={onHover} onPrio={(p) => onPrio(c, p)} />
        ))}
      </div>
      <Composer
        board={board}
        people={s.travellers}
        onAdd={(t) => {
          const p = parseQuickAdd(t, s.travellers, board.labels);
          if (!p.title) return false;
          addCard(board.id, list.id, p.title, {
            ...(p.priority != null && { priority: p.priority }),
            members: p.members,
            labels: p.labels,
            ...(p.due && { due: p.due }),
            ...(p.cost != null && { cost: p.cost }),
          });
          return true;
        }}
      />
    </section>
  );
}

function DraggableCard({ board, card, e, onOpen, onHover, onPrio }: { board: Board; card: BoardCard; e: EffPrio; onOpen: () => void; onHover: (id: string | null) => void; onPrio: (p: Prio) => void }) {
  const drag = useDraggable({ id: card.id });
  const drop = useDroppable({ id: `card:${card.id}` });
  return (
    <div
      ref={(n) => {
        drag.setNodeRef(n);
        drop.setNodeRef(n);
      }}
      data-flip={card.id}
      data-dragging={drag.isDragging ? "1" : undefined}
      {...drag.attributes}
      {...drag.listeners}
      onClick={onOpen}
      onMouseEnter={() => onHover(card.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(card.id)}
      onKeyDown={(ev) => {
        if (ev.key === "Enter") onOpen();
        drag.listeners?.onKeyDown?.(ev);
      }}
      className={cx("relative rounded-[var(--radius-sm)] outline-offset-2", drag.isDragging && "opacity-35")}
    >
      {drop.isOver && !drag.isDragging && <span className="absolute -top-1.5 right-1 left-1 h-[3px] rounded-full bg-sage-500" />}
      <CardTile board={board} card={card} e={e} onPrio={onPrio} />
    </div>
  );
}

/** Small flag pill. Click it to pick a priority right on the card. */
function PrioPill({ e, onPrio }: { e: EffPrio; onPrio?: (p: Prio) => void }) {
  const { tr, lang } = useT();
  const [open, setOpen] = useState(false);
  const why = whyText(e, tr);
  const P = PRIO[e.p];
  const stop = (ev: { stopPropagation: () => void }) => ev.stopPropagation();
  if (open && onPrio)
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-linen p-0.5" onClick={stop} onPointerDown={stop} onKeyDown={stop} style={{ animation: "pop 220ms var(--ease-spring) both" }}>
        {PRIOS.map((p) => (
          <button
            key={p}
            aria-label={lang === "fr" ? PRIO[p].fr : PRIO[p].en}
            title={lang === "fr" ? PRIO[p].fr : PRIO[p].en}
            onClick={() => {
              onPrio(p);
              setOpen(false);
            }}
            className={cx("grid h-6 w-6 place-items-center rounded-full transition-transform hover:scale-110", e.set === p && "ring-2 ring-ink/70")}
            style={{ background: PRIO[p].solid }}
          >
            <FlagGlyph p={p} white />
          </button>
        ))}
        <button aria-label={tr("Close", "Fermer")} onClick={() => setOpen(false)} className="grid h-6 w-6 place-items-center rounded-full text-ink-3 hover:bg-white">
          <Icon name="close" size={13} />
        </button>
      </span>
    );
  if (e.p === 0)
    return onPrio ? (
      <button
        onClick={(ev) => {
          stop(ev);
          setOpen(true);
        }}
        onPointerDown={stop}
        aria-label={tr("Set priority", "Choisir la priorité")}
        className="inline-flex h-[20px] items-center gap-1 rounded-[4px] px-1 text-ink-3 opacity-0 transition-opacity [@media(hover:none)]:opacity-60 group-hover/tile:opacity-100 focus:opacity-100 hover:bg-linen"
      >
        <FlagGlyph p={0} />
      </button>
    ) : null;
  return (
    <button
      onClick={(ev) => {
        stop(ev);
        if (onPrio) setOpen(true);
      }}
      onPointerDown={stop}
      title={why ? `${lang === "fr" ? P.fr : P.en} · ${why}` : lang === "fr" ? P.fr : P.en}
      aria-label={tr(`Priority: ${P.en}`, `Priorité : ${P.fr}`) + (why ? ` (${why})` : "")}
      className="inline-flex h-[20px] items-center gap-1 rounded-[4px] px-1.5 text-[13px] font-semibold"
      style={{ background: P.bg, color: P.fg }}
    >
      <FlagGlyph p={e.p} />
      {lang === "fr" ? P.short[1] : P.short[0]}
      {e.why && (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      )}
    </button>
  );
}

export function FlagGlyph({ p, white, size = 12 }: { p: Prio; white?: boolean; size?: number }) {
  const c = white ? "#fff" : p === 0 ? "currentColor" : PRIO[p].solid;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M5 21V4" stroke={c} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 4h12l-2.5 4.5L17 13H5z" fill={p === 0 && !white ? "none" : c} stroke={c} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function CardTile({ board, card, e, lifted, onPrio }: { board: Board; card: BoardCard; e?: EffPrio; lifted?: boolean; onPrio?: (p: Prio) => void }) {
  const { s } = useStore();
  const { patchCard } = usePlanner();
  const { tr, lang } = useT();
  const labels = card.labels.map((id) => board.labels.find((l) => l.id === id)).filter(Boolean);
  const done = card.checklist.filter((x) => x.done).length;
  const due = dueState(card);
  const people = card.members.map((id) => s.travellers.find((t) => t.id === id)).filter(Boolean);
  const pe = e ?? { p: (card.priority ?? 0) as Prio, set: (card.priority ?? 0) as Prio, why: null };
  const waiting = openBlockers(board, card);
  const stop = (ev: { stopPropagation: () => void }) => ev.stopPropagation();
  return (
    <article
      className={cx(
        "group/tile relative cursor-pointer overflow-hidden rounded-[var(--radius-sm)] bg-white shadow-[0_1px_1px_rgb(30_34_25/0.08),0_0_0_1px_rgb(30_34_25/0.05)] transition-shadow hover:shadow-[0_1px_1px_rgb(30_34_25/0.08),0_0_0_2px_var(--color-sage-300)]",
        lifted && "rotate-[2.5deg] cursor-grabbing shadow-[var(--shadow-3)]",
        card.complete && "opacity-80",
      )}
    >
      {pe.p > 0 && !card.complete && <span aria-hidden className="absolute top-0 bottom-0 left-0 z-[1] w-[4px]" style={{ background: PRIO[pe.p].solid }} />}
      {card.destId && BY_ID[card.destId] ? <DestCover id={card.destId} /> : card.cover && <div className="h-8" style={{ background: LABEL_HEX[card.cover].solid }} />}
      <div className="px-3 pt-2.5 pb-2">
        {(labels.length > 0 || pe.p > 0 || onPrio) && (
          <div className="mb-1.5 flex min-h-[20px] flex-wrap items-center gap-1">
            <PrioPill e={pe} onPrio={onPrio} />
            {labels.map((l) => (
              <span key={l!.id} className="h-[18px] rounded-[4px] px-1.5 text-[13px] leading-[18px] font-semibold" style={{ background: LABEL_HEX[l!.color].bg, color: LABEL_HEX[l!.color].fg }}>
                {l!.name}
              </span>
            ))}
          </div>
        )}
        <div className="flex items-start gap-1.5">
          {!lifted && (
            <button
              aria-label={card.complete ? tr("Mark as not done", "Marquer comme pas fait") : tr("Mark as done", "Marquer comme fait")}
              aria-pressed={!!card.complete}
              onClick={(ev) => {
                stop(ev);
                patchCard(board.id, card.id, { complete: !card.complete });
              }}
              onPointerDown={stop}
              className={cx(
                "mt-[2px] grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.6px] transition-all",
                card.complete ? "border-sage-600 bg-sage-600 text-white" : "pointer-events-none -ml-6 border-ink-3/60 opacity-0 group-hover/tile:pointer-events-auto group-hover/tile:ml-0 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:ml-0 [@media(hover:none)]:opacity-100 group-hover/tile:opacity-100 hover:border-sage-600 focus:ml-0 focus:opacity-100",
              )}
            >
              {card.complete && <Icon name="check" size={12} />}
            </button>
          )}
          <p className={cx("min-w-0 flex-1 text-[15.5px] leading-snug transition-[margin]", card.complete && "text-ink-3 line-through decoration-ink-3/40")}>{card.title}</p>
        </div>
        {waiting.length > 0 && (
          <p className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-[4px] bg-linen px-1.5 py-0.5 text-[13px] font-medium text-ink-2" title={waiting.map((w) => w.title).join(" · ")}>
            <Icon name="lock" size={13} />
            <span className="truncate">{tr("Waiting on", "Attend")} {waiting[0].title}{waiting.length > 1 ? ` +${waiting.length - 1}` : ""}</span>
          </p>
        )}
        {(card.due || card.checklist.length > 0 || card.comments.length > 0 || card.desc || card.link || card.cost || people.length > 0 || card.votes.length > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px] text-ink-3">
            {card.due && (
              <span
                className={cx(
                  "inline-flex h-[20px] items-center gap-1 rounded-[4px] px-1.5 font-semibold",
                  due === "late" && "bg-brick text-white",
                  due === "soon" && "bg-ochre-50 text-[#6e4f12]",
                  due === "done" && "bg-sage-600 text-white",
                )}
              >
                <Icon name="clock" size={14} />
                {due === "late" ? tr("Late · ", "En retard · ") : ""}
                {fmtDate(card.due, lang, { day: "numeric", month: "short" })}
              </span>
            )}
            {card.desc && <Icon name="list" size={15} aria-label={tr("Has notes", "A des notes")} />}
            {card.checklist.length > 0 && (
              <span className={cx("inline-flex items-center gap-1", done === card.checklist.length && "rounded-[4px] bg-sage-600 px-1.5 font-semibold text-white")}>
                <Icon name="check" size={14} />
                <span className="num">{done}/{card.checklist.length}</span>
              </span>
            )}
            {card.comments.length > 0 && (
              <span className="inline-flex items-center gap-1">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z" /></svg>
                <span className="num">{card.comments.length}</span>
              </span>
            )}
            {card.link && <Icon name="link" size={15} />}
            {!!card.cost && <span className="num font-semibold text-ink-2">{fmtMoney(card.cost, lang)}</span>}
            {card.votes.length > 0 && (
              <span className="inline-flex items-center gap-0.5 text-clay-500">
                <Icon name="heart" size={14} fill="currentColor" />
                <span className="num">{card.votes.length}</span>
              </span>
            )}
            <span className="flex-1" />
            {people.length > 0 && <AvatarGroup size={22} people={people.map((t) => ({ name: t!.name, tone: t!.id === s.travellers[0]?.id ? "clay" : "sage" }))} />}
          </div>
        )}
        {card.checklist.length > 0 && done > 0 && done < card.checklist.length && (
          <span className="mt-2 block h-1 overflow-hidden rounded-full bg-sand">
            <span className="block h-full rounded-full bg-sage-400" style={{ width: `${(done / card.checklist.length) * 100}%` }} />
          </span>
        )}
      </div>
    </article>
  );
}

function DestCover({ id }: { id: string }) {
  const { data } = usePhoto(BY_ID[id]);
  return <Photo src={data?.src} alt="" className="h-[108px]" />;
}

/** "+ Add a card", with one-line shortcuts: !! @sarah #stay 12/03 400€. Empty submissions shake. */
function Composer({ board, people, onAdd }: { board: Board; people: { id: string; name: string }[]; onAdd: (t: string) => boolean }) {
  const { tr, lang } = useT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const [shake, setShake] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const parsed = useMemo(() => (v.trim() ? parseQuickAdd(v, people, board.labels) : null), [v, people, board.labels]);
  const submit = () => {
    if (!v.trim() || !onAdd(v.trim())) {
      setShake((n) => n + 1);
      ref.current?.focus();
      return;
    }
    setV("");
    ref.current?.focus();
  };
  if (!open)
    return (
      <button className="m-1.5 flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[15px] font-medium text-ink-2 hover:bg-ink/6 hover:text-ink" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> {tr("Add a card", "Ajouter une carte")}
      </button>
    );
  const chips: ReactNode[] = [];
  if (parsed) {
    if (parsed.priority) chips.push(<span key="p" className="inline-flex h-[20px] items-center gap-1 rounded-[4px] px-1.5 font-semibold" style={{ background: PRIO[parsed.priority].bg, color: PRIO[parsed.priority].fg }}><FlagGlyph p={parsed.priority} />{lang === "fr" ? PRIO[parsed.priority].fr : PRIO[parsed.priority].en}</span>);
    for (const m of parsed.members) chips.push(<span key={m} className="rounded-[4px] bg-linen px-1.5 font-semibold">@{people.find((p) => p.id === m)?.name}</span>);
    for (const id of parsed.labels) {
      const l = board.labels.find((x) => x.id === id)!;
      chips.push(<span key={id} className="rounded-[4px] px-1.5 font-semibold" style={{ background: LABEL_HEX[l.color].bg, color: LABEL_HEX[l.color].fg }}>{l.name}</span>);
    }
    if (parsed.due) chips.push(<span key="d" className="inline-flex items-center gap-1 rounded-[4px] bg-linen px-1.5 font-semibold"><Icon name="clock" size={13} />{fmtDate(parsed.due, lang, { weekday: "short", day: "numeric", month: "short" })}</span>);
    if (parsed.cost != null) chips.push(<span key="c" className="num rounded-[4px] bg-linen px-1.5 font-semibold">{fmtMoney(parsed.cost, lang)}</span>);
  }
  return (
    <div className="p-2" key={shake} style={{ animation: shake ? "shake 360ms var(--ease-in-out)" : undefined }}>
      <textarea
        ref={ref}
        autoFocus
        rows={2}
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
          if (e.key === "Escape") setOpen(false);
        }}
        placeholder={tr("What needs doing?  !! @name #label 12/03 400€", "Qu'est-ce qu'il faut faire ?  !! @nom #étiquette 12/03 400€")}
        className={cx("field min-h-0 resize-none py-2 text-[15.5px]", shake > 0 && !v && "shadow-[inset_0_0_0_2px_var(--color-brick)]")}
      />
      {chips.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[13px]" aria-live="polite" style={{ animation: "fade 160ms both" }}>
          <span className="text-ink-3">{parsed?.title ? "→" : tr("Add a title", "Ajoutez un titre")}</span>
          {chips}
        </div>
      )}
      <div className="mt-1.5 flex items-center gap-1">
        <button className="btn btn-primary btn-sm" onClick={submit}>{tr("Add card", "Ajouter")}</button>
        <button className="icon-btn h-8 w-8" onClick={() => { setOpen(false); setV(""); }} aria-label={tr("Cancel", "Annuler")}>
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  );
}

function AddList({ onAdd, label }: { onAdd: (name: string) => void; label: string }) {
  const { tr } = useT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="flex h-11 w-[284px] shrink-0 items-center gap-2 rounded-[var(--radius-md)] bg-white/30 px-3 text-[15.5px] font-semibold text-current backdrop-blur-sm hover:bg-white/45">
        <Icon name="plus" size={16} /> {label}
      </button>
    );
  return (
    <form
      className="w-[284px] shrink-0 rounded-[var(--radius-md)] bg-ivory p-2 text-ink"
      onSubmit={(e) => {
        e.preventDefault();
        if (v.trim()) onAdd(v.trim());
        setV("");
      }}
    >
      <input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={tr("List name", "Nom de la liste")} className="field h-9 text-[15.5px]" onKeyDown={(e) => e.key === "Escape" && setOpen(false)} />
      <div className="mt-1.5 flex gap-1">
        <button className="btn btn-primary btn-sm">{tr("Add list", "Ajouter")}</button>
        <button type="button" className="icon-btn h-8 w-8" onClick={() => setOpen(false)} aria-label={tr("Cancel", "Annuler")}>
          <Icon name="close" size={16} />
        </button>
      </div>
    </form>
  );
}
