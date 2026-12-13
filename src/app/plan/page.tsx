"use client";

import { dname } from "@/lib/logic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DndContext, PointerSensor, KeyboardSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { BY_ID } from "@/data/destinations";
import { useStore } from "@/lib/store";
import { fmtDate, fmtMoney, useT } from "@/lib/i18n";
import { ITEM_KINDS, ITEM_STATUSES, uid, type ItemKind, type ItemStatus, type PlanItem } from "@/lib/model";
import { Icon, type IconName } from "@/components/Icon";
import { AvatarGroup, Confirm, Empty, Field, Sheet, Tabs, Tip, cx } from "@/components/ui";
import { Budget, Documents, Itinerary, Packing, Route } from "./PlanExtras";
import { GooeyAdd, ItemSheet, KIND_META, STATUS_META } from "@/components/PlanItem";

type Tab = "board" | "itinerary" | "route" | "budget" | "documents" | "packing";

export default function Page() {
  return (
    <Suspense>
      <Plan />
    </Suspense>
  );
}

function Plan() {
  const { s } = useStore();
  const { tr, lang } = useT();
  const sp = useSearchParams();
  const router = useRouter();
  const [tab, setTabState] = useState<Tab>((sp.get("tab") as Tab) || "board");
  const setTab = (t: Tab) => {
    setTabState(t);
    router.replace(`/plan?tab=${t}`, { scroll: false });
  };
  const [editing, setEditing] = useState<PlanItem | "new" | null>(null);
  const [kind, setKind] = useState<ItemKind | undefined>(undefined);
  const chosen = s.choice.destIds.map((id) => BY_ID[id]).filter(Boolean);

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">{tr("Steps 4 and 5 · Plan every detail, get ready", "Étapes 4 et 5 · Tout organiser, être prêts")}</p>
          <h1 className="display text-[34px] leading-tight md:text-[44px]">
            {chosen.length ? chosen.map((d) => dname(d, lang)).join(" + ") : tr("Our trip", "Notre voyage")}
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-3">
            {s.trip.start
              ? `${fmtDate(s.trip.start, lang, { day: "numeric", month: "long", year: "numeric" })} · ${tr(`${s.trip.nights} nights`, `${s.trip.nights} nuits`)} · ${fmtMoney(s.trip.budget, lang)}`
              : tr("Set your dates in the account center", "Indiquez vos dates dans le centre du compte")}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" /> {tr("Add to the plan", "Ajouter au plan")}
        </button>
      </header>

      {!s.choice.lockedAt && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] bg-clay-50 px-4 py-3 text-[14px] text-clay-800">
          <Icon name="info" />
          <span className="flex-1">{tr("You haven't locked a destination yet. You can already collect ideas here.", "Vous n'avez pas encore validé de destination. Vous pouvez déjà rassembler des idées ici.")}</span>
          <Link href="/shortlist?tab=decide" className="font-semibold underline">{tr("Go decide", "Décider")}</Link>
        </div>
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "board", label: tr("Board", "Tableau"), count: s.items.length },
          { value: "itinerary", label: tr("Day by day", "Jour par jour") },
          { value: "route", label: tr("Map", "Carte") },
          { value: "budget", label: tr("Budget", "Budget") },
          { value: "documents", label: tr("Documents & to-dos", "Documents et tâches") },
          { value: "packing", label: tr("Packing", "Valise") },
        ]}
      />
      <div key={tab} className="pt-6" style={{ animation: "fade-up 260ms both" }}>
        {tab === "board" && <Board onOpen={setEditing} onAdd={() => setEditing("new")} />}
        {tab === "itinerary" && <Itinerary onOpen={setEditing} />}
        {tab === "route" && <Route onOpen={setEditing} />}
        {tab === "budget" && <Budget />}
        {tab === "documents" && <Documents />}
        {tab === "packing" && <Packing />}
      </div>
      <ItemSheet item={editing} kind={kind} onClose={() => { setEditing(null); setKind(undefined); }} />
      <GooeyAdd onPick={(k) => { setKind(k); setEditing("new"); }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Kanban board                                                       */
/* ------------------------------------------------------------------ */
function Board({ onOpen, onAdd }: { onOpen: (i: PlanItem) => void; onAdd: () => void }) {
  const { s, update } = useStore();
  const { tr, L } = useT();
  const [kind, setKind] = useState<ItemKind | "all">("all");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const items = s.items.filter((i) => kind === "all" || i.kind === kind);

  const onDragEnd = (e: DragEndEvent) => {
    const status = e.over?.id as ItemStatus | undefined;
    if (!status) return;
    const it = s.items.find((x) => x.id === e.active.id);
    if (!it || it.status === status) return;
    update(
      (p) => ({ ...p, items: p.items.map((x) => (x.id === it.id ? { ...x, status, updatedAt: new Date().toISOString() } : x)) }),
      { en: `moved ${it.title} to ${STATUS_META[status].en.toLowerCase()}`, fr: `a passé ${it.title} en ${STATUS_META[status].fr.toLowerCase()}` },
    );
  };

  if (!s.items.length)
    return (
      <Empty
        icon="board"
        title={tr("The board is empty", "Le tableau est vide")}
        body={tr("Add flights, stays, restaurants and activities. Save places straight from any destination's Places tab.", "Ajoutez vols, hébergements, restaurants et activités. Enregistrez des adresses depuis l'onglet Adresses de chaque destination.")}
        action={<button className="btn btn-primary" onClick={onAdd}><Icon name="plus" /> {tr("Add the first item", "Ajouter le premier élément")}</button>}
      />
    );

  return (
    <div>
      <div className="scroll-x -mx-4 mb-5 flex gap-2 px-4 md:mx-0 md:px-0">
        <button className="chip" aria-pressed={kind === "all"} onClick={() => setKind("all")}>{tr("Everything", "Tout")}</button>
        {ITEM_KINDS.map((k) => (
          <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
            <Icon name={KIND_META[k].icon} size={14} /> {L(KIND_META[k])}
          </button>
        ))}
      </div>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="scroll-x snap-x -mx-4 flex gap-4 px-4 pb-4 md:mx-0 md:grid md:grid-cols-5 md:px-0">
          {ITEM_STATUSES.map((st) => (
            <Column key={st} status={st} items={items.filter((i) => i.status === st)} onOpen={onOpen} />
          ))}
        </div>
      </DndContext>
      <p className="mt-2 text-[12.5px] text-ink-3">{tr("Drag cards between columns, or open one to edit it.", "Glissez les cartes d'une colonne à l'autre, ou ouvrez-en une pour la modifier.")}</p>
    </div>
  );
}

function Column({ status, items, onOpen }: { status: ItemStatus; items: PlanItem[]; onOpen: (i: PlanItem) => void }) {
  const { L, lang } = useT();
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const total = items.reduce((a, i) => a + (i.cost ?? 0), 0);
  return (
    <div ref={setNodeRef} className={cx("snap-start flex w-[78vw] max-w-[300px] shrink-0 flex-col rounded-[var(--radius-lg)] bg-linen/70 p-2.5 transition-colors md:w-auto md:max-w-none", isOver && "bg-sage-100")}>
      <div className="flex items-center gap-2 px-1.5 pt-1 pb-3">
        <span className={cx("h-2 w-2 rounded-full", STATUS_META[status].dot)} />
        <span className="text-[13px] font-semibold">{L(STATUS_META[status])}</span>
        <span className="num text-[12px] text-ink-3">{items.length}</span>
        <div className="flex-1" />
        {total > 0 && <span className="num text-[11.5px] text-ink-3">{fmtMoney(total, lang)}</span>}
      </div>
      <div className="flex min-h-24 flex-col gap-2">
        {items.map((i) => (
          <ItemCard key={i.id} item={i} onOpen={() => onOpen(i)} />
        ))}
      </div>
    </div>
  );
}

function ItemCard({ item, onOpen }: { item: PlanItem; onOpen: () => void }) {
  const { s } = useStore();
  const { L, lang } = useT();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  const likers = item.likes.map((id) => s.travellers.find((t) => t.id === id)).filter(Boolean);
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0) rotate(2deg)` : undefined }}
      className={cx("cursor-grab rounded-[var(--radius-md)] bg-white p-3 shadow-[var(--shadow-1)] transition-shadow hover:shadow-[var(--shadow-2)] active:cursor-grabbing", isDragging && "z-20 shadow-[var(--shadow-3)]")}
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-[11.5px] text-ink-3">
        <Icon name={KIND_META[item.kind].icon} size={13} />
        {L(KIND_META[item.kind])}
        {item.destId && BY_ID[item.destId] && <span className="truncate">· {dname(BY_ID[item.destId], lang)}</span>}
      </div>
      <p className="text-[14px] leading-snug font-semibold">{item.title}</p>
      <div className="mt-2 flex items-center gap-2 text-[12px] text-ink-3">
        {item.date && <span className="num">{fmtDate(item.date, lang, { day: "numeric", month: "short" })}</span>}
        {item.cost != null && item.cost > 0 && <span className="num">{fmtMoney(item.cost, lang)}</span>}
        {item.ref && <Icon name="ticket" size={13} />}
        <div className="flex-1" />
        {likers.length > 0 && <AvatarGroup size={20} people={likers.map((t) => ({ name: t!.name, tone: t!.id === s.travellers[0].id ? "clay" : "sage" }))} />}
      </div>
    </div>
  );
}

