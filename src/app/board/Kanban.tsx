"use client";

import { useRef, useState } from "react";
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
import { usePhoto } from "@/components/DestinationCard";
import { BY_ID } from "@/data/destinations";
import { LABEL_HEX, dueState, liveCards, liveLists, type Board, type BoardCard, type BoardList } from "@/lib/boards";
import { usePlanner } from "./usePlanner";

export interface CardFilter {
  q: string;
  labels: string[];
  members: string[];
  due: "any" | "late" | "week" | "none";
}
export const NO_FILTER: CardFilter = { q: "", labels: [], members: [], due: "any" };

export function matches(c: BoardCard, f: CardFilter) {
  if (f.q && !(c.title + " " + (c.desc ?? "")).toLowerCase().includes(f.q.toLowerCase())) return false;
  if (f.labels.length && !f.labels.some((l) => c.labels.includes(l))) return false;
  if (f.members.length && !f.members.some((m) => c.members.includes(m))) return false;
  const d = dueState(c);
  if (f.due === "late" && d !== "late") return false;
  if (f.due === "week" && d !== "soon" && d !== "late") return false;
  if (f.due === "none" && c.due) return false;
  return true;
}

export function Kanban({ board, filter, onOpen }: { board: Board; filter: CardFilter; onOpen: (c: BoardCard) => void }) {
  const { moveCard, addList } = usePlanner();
  const { update } = useStore();
  const { tr } = useT();
  const [dragging, setDragging] = useState<BoardCard | null>(null);
  const [party, setParty] = useState(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const lists = liveLists(board);

  const onStart = (e: DragStartEvent) => setDragging(board.cards.find((c) => c.id === e.active.id) ?? null);
  const onEnd = (e: DragEndEvent) => {
    setDragging(null);
    const over = e.over?.id ? String(e.over.id) : null;
    if (!over) return;
    const cardId = String(e.active.id);
    let listId: string;
    let before: string | null = null;
    if (over.startsWith("list:")) listId = over.slice(5);
    else {
      const target = board.cards.find((c) => c.id === over.slice(5));
      if (!target || target.id === cardId) return;
      listId = target.listId;
      before = target.id;
    }
    const card = board.cards.find((c) => c.id === cardId);
    if (card && card.listId === listId && !before) return;
    if (moveCard(board.id, cardId, listId, before)) {
      setParty((n) => n + 1);
      const name = lists.find((l) => l.id === listId)?.name ?? "";
      update((p) => p, { en: `moved “${card?.title}” to ${name}`, fr: `a déplacé « ${card?.title} » dans ${name}` });
    }
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setDragging(null)}>
      <div className="scroll-x flex items-start gap-3 px-4 pb-6 md:px-6">
        {lists.map((l) => (
          <Column key={l.id} board={board} list={l} filter={filter} onOpen={onOpen} />
        ))}
        <AddList onAdd={(name) => addList(board.id, name)} label={tr("Add a list", "Ajouter une liste")} />
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }}>
        {dragging ? <CardTile board={board} card={dragging} lifted /> : null}
      </DragOverlay>
      <Confetti fire={party} />
    </DndContext>
  );
}

function Column({ board, list, filter, onOpen }: { board: Board; list: BoardList; filter: CardFilter; onOpen: (c: BoardCard) => void }) {
  const { addCard, patchList } = usePlanner();
  const { tr, lang } = useT();
  const { setNodeRef, isOver } = useDroppable({ id: `list:${list.id}` });
  const all = liveCards(board, list.id);
  const cards = all.filter((c) => matches(c, filter));
  const [renaming, setRenaming] = useState(false);
  const total = all.reduce((a, c) => a + (c.cost ?? 0), 0);

  return (
    <section
      ref={setNodeRef}
      aria-label={list.name}
      className={cx(
        "flex max-h-[calc(100svh-230px)] w-[272px] shrink-0 flex-col rounded-[var(--radius-md)] bg-ivory/92 text-ink shadow-[0_1px_0_rgb(30_34_25/0.08)] backdrop-blur-sm transition-[background-color,box-shadow] duration-150",
        isOver && "bg-sage-50 shadow-[0_0_0_2px_var(--color-sage-500)]",
      )}
    >
      <header className="flex items-center gap-1.5 px-3 pt-2.5 pb-1.5">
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
        <span className="num text-[13.5px] text-ink-3">{cards.length !== all.length ? `${cards.length}/${all.length}` : all.length}</span>
        <Popover
          align="end"
          width={230}
          label={list.name}
          trigger={({ toggle, open }) => (
            <button className="icon-btn h-7 w-7" onClick={toggle} aria-expanded={open} aria-label={tr("List actions", "Actions de la liste")}>
              <Icon name="dots" size={16} />
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuItem icon="edit" onClick={() => { setRenaming(true); close(); }}>{tr("Rename", "Renommer")}</MenuItem>
              <MenuItem icon="check" onClick={() => { patchList(board.id, list.id, { done: !list.done }); close(); }}>
                {list.done ? tr("Not a “done” list", "Pas une liste « fait »") : tr("Mark as the “done” list", "En faire la liste « fait »")}
              </MenuItem>
              <MenuItem icon="trash" danger onClick={() => { patchList(board.id, list.id, { deleted: true }); close(); }}>{tr("Delete list", "Supprimer la liste")}</MenuItem>
            </>
          )}
        </Popover>
      </header>
      {total > 0 && <p className="num -mt-1 px-3 pb-1 text-[13px] font-semibold text-ink-3">{fmtMoney(total, lang)}</p>}
      <div className="flex min-h-10 flex-col gap-2 overflow-y-auto px-2 pb-1">
        {cards.map((c) => (
          <DraggableCard key={c.id} board={board} card={c} onOpen={() => onOpen(c)} />
        ))}
      </div>
      <Composer onAdd={(t) => addCard(board.id, list.id, t)} />
    </section>
  );
}

function DraggableCard({ board, card, onOpen }: { board: Board; card: BoardCard; onOpen: () => void }) {
  const drag = useDraggable({ id: card.id });
  const drop = useDroppable({ id: `card:${card.id}` });
  return (
    <div
      ref={(n) => {
        drag.setNodeRef(n);
        drop.setNodeRef(n);
      }}
      {...drag.attributes}
      {...drag.listeners}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
        drag.listeners?.onKeyDown?.(e);
      }}
      className={cx("relative rounded-[var(--radius-sm)] outline-offset-2", drag.isDragging && "opacity-35")}
    >
      {drop.isOver && !drag.isDragging && <span className="absolute -top-1.5 right-1 left-1 h-[3px] rounded-full bg-sage-500" />}
      <CardTile board={board} card={card} />
    </div>
  );
}

export function CardTile({ board, card, lifted }: { board: Board; card: BoardCard; lifted?: boolean }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const labels = card.labels.map((id) => board.labels.find((l) => l.id === id)).filter(Boolean);
  const done = card.checklist.filter((x) => x.done).length;
  const due = dueState(card);
  const people = card.members.map((id) => s.travellers.find((t) => t.id === id)).filter(Boolean);
  return (
    <article
      className={cx(
        "cursor-pointer overflow-hidden rounded-[var(--radius-sm)] bg-white shadow-[0_1px_1px_rgb(30_34_25/0.08),0_0_0_1px_rgb(30_34_25/0.05)] transition-shadow hover:shadow-[0_1px_1px_rgb(30_34_25/0.08),0_0_0_2px_var(--color-sage-300)]",
        lifted && "rotate-[2.5deg] cursor-grabbing shadow-[var(--shadow-3)]",
        card.complete && "opacity-80",
      )}
    >
      {card.destId && BY_ID[card.destId] ? <DestCover id={card.destId} /> : card.cover && <div className="h-8" style={{ background: LABEL_HEX[card.cover].solid }} />}
      <div className="px-3 pt-2.5 pb-2">
        {labels.length > 0 && (
          <div className="mb-1.5 flex flex-wrap gap-1">
            {labels.map((l) => (
              <span key={l!.id} className="h-[18px] rounded-[4px] px-1.5 text-[13px] leading-[18px] font-semibold" style={{ background: LABEL_HEX[l!.color].bg, color: LABEL_HEX[l!.color].fg }}>
                {l!.name}
              </span>
            ))}
          </div>
        )}
        <p className={cx("text-[15.5px] leading-snug", card.complete && "text-ink-3 line-through decoration-ink-3/40")}>{card.title}</p>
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
      </div>
    </article>
  );
}

function DestCover({ id }: { id: string }) {
  const { data } = usePhoto(BY_ID[id]);
  return <Photo src={data?.src} alt="" className="h-[108px]" />;
}

/** "+ Add a card": empty submissions shake instead of failing silently. */
function Composer({ onAdd }: { onAdd: (t: string) => void }) {
  const { tr } = useT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const [shake, setShake] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const submit = () => {
    if (!v.trim()) {
      setShake((n) => n + 1);
      ref.current?.focus();
      return;
    }
    onAdd(v.trim());
    setV("");
    ref.current?.focus();
  };
  if (!open)
    return (
      <button className="m-1.5 flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[15px] font-medium text-ink-2 hover:bg-ink/6 hover:text-ink" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} /> {tr("Add a card", "Ajouter une carte")}
      </button>
    );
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
        placeholder={tr("What needs doing?", "Qu'est-ce qu'il faut faire ?")}
        className={cx("field min-h-0 resize-none py-2 text-[15.5px]", shake > 0 && !v && "shadow-[inset_0_0_0_2px_var(--color-brick)]")}
      />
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
      <button onClick={() => setOpen(true)} className="flex h-11 w-[272px] shrink-0 items-center gap-2 rounded-[var(--radius-md)] bg-white/30 px-3 text-[15.5px] font-semibold text-current backdrop-blur-sm hover:bg-white/45">
        <Icon name="plus" size={16} /> {label}
      </button>
    );
  return (
    <form
      className="w-[272px] shrink-0 rounded-[var(--radius-md)] bg-ivory p-2 text-ink"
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
