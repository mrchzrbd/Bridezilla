"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { AvatarGroup, Confirm, Modal, Popover, MenuItem, SearchInput, Segmented, Tip, cx } from "@/components/ui";
import {
  BG_NAME,
  BOARD_BGS,
  DARK_BGS,
  HONEYMOON_BOARD_ID,
  LABEL_HEX,
  TEMPLATES,
  TPL,
  bgClass,
  dueState,
  liveCards,
  type Board,
  type BoardCard,
  type TemplateId,
} from "@/lib/boards";
import { FlagGlyph, Kanban, NO_FILTER, SHORTCUTS, type CardFilter } from "./Kanban";
import { FocusView, TopThree } from "./Focus";
import { PRIO, PRIOS, boardPriorities, openBlockers } from "@/lib/priority";
import { CardSheet } from "./CardSheet";
import { CalendarView, NotesWall, TableView } from "./Views";
import { usePlanner } from "./usePlanner";

type View = "board" | "focus" | "calendar" | "table" | "notes";

export default function Page() {
  return (
    <Suspense>
      <Planner />
    </Suspense>
  );
}

function Planner() {
  const { s } = useStore();
  const { tr } = useT();
  const { boards, createBoard, patchBoard } = usePlanner();
  const sp = useSearchParams();
  const router = useRouter();
  const view = (sp.get("view") as View) || "board";
  const [boardId, setBoardId] = useState<string | null>(sp.get("b"));
  const [open, setOpen] = useState<{ board: string; card: string } | null>(null);
  const [filter, setFilter] = useState<CardFilter>(NO_FILTER);
  const [newBoard, setNewBoard] = useState(false);
  const [help, setHelp] = useState(false);

  const board = boards.find((b) => b.id === boardId) ?? boards.find((b) => b.starred) ?? boards[0];
  const go = (patch: { view?: View; b?: string }) => {
    const q = new URLSearchParams(sp.toString());
    if (patch.view) q.set("view", patch.view);
    if (patch.b) {
      q.set("b", patch.b);
      setBoardId(patch.b);
    }
    router.replace(`/board?${q}`, { scroll: false });
  };
  const openBoard = boards.find((b) => b.id === open?.board) ?? board;

  if (!board) return <div className="min-h-[60svh]" />;
  const dark = DARK_BGS.has(board.bg) && view !== "notes";
  const active = filter.q || filter.labels.length || filter.members.length || filter.due !== "any" || filter.prio.length || filter.waiting;

  return (
    <div className={cx("relative min-h-[calc(100svh-64px)]", view === "notes" ? "bbg-paper" : bgClass(board.bg), dark ? "text-white" : "text-ink")}>
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4 pb-3 md:px-6">
        <BoardSwitcher boards={boards} current={board} onPick={(id) => go({ b: id })} onNew={() => setNewBoard(true)} dark={dark} />
        {view !== "notes" && view !== "calendar" && (
          <>
            <input
              key={board.id + board.name}
              defaultValue={board.name}
              aria-label={tr("Board name", "Nom du tableau")}
              onBlur={(e) => e.target.value.trim() && e.target.value !== board.name && patchBoard(board.id, (b) => ({ ...b, name: e.target.value.trim() }))}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className={cx("display h-10 min-w-0 rounded-lg bg-transparent px-2 text-[22px] focus:outline-none md:text-[26px]", dark ? "hover:bg-white/15 focus:bg-white/20" : "hover:bg-ink/6 focus:bg-white")}
              style={{ width: `${Math.max(6, board.name.length + 1)}ch` }}
            />
            <button
              className={cx("icon-btn", dark && "text-white hover:bg-white/15 hover:text-white")}
              onClick={() => patchBoard(board.id, (b) => ({ ...b, starred: !b.starred }))}
              aria-pressed={board.starred}
              aria-label={tr("Star this board", "Mettre en favori")}
            >
              <Icon name="star" fill={board.starred ? "currentColor" : "none"} className={board.starred ? "text-ochre" : ""} style={{ animation: board.starred ? "pop 360ms var(--ease-spring)" : undefined }} key={String(board.starred)} />
            </button>
          </>
        )}
        <div className="flex-1" />
        <Segmented<View>
          size="sm"
          label={tr("View", "Vue")}
          value={view}
          onChange={(v) => go({ view: v })}
          options={[
            { value: "board", label: tr("Board", "Tableau"), icon: "board" },
            { value: "focus", label: tr("Priorities", "Priorités"), icon: "sliders" },
            { value: "calendar", label: tr("Calendar", "Calendrier"), icon: "calendar" },
            { value: "table", label: tr("Table", "Liste"), icon: "list" },
            { value: "notes", label: tr("Notes", "Notes"), icon: "edit" },
          ]}
        />
      </div>

      {view !== "notes" && (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-4 md:px-6">
          <span className="mr-1"><AvatarGroup size={28} people={s.travellers.map((t, i) => ({ name: t.name, tone: i === 0 ? "clay" : "sage" }))} /></span>
          <FilterButton board={board} filter={filter} setFilter={setFilter} dark={dark} />
          <BoardPulse board={board} filter={filter} setFilter={setFilter} dark={dark} />
          {active ? (
            <button className={cx("btn btn-sm", dark ? "bg-white/15 text-white hover:bg-white/25" : "btn-ghost")} onClick={() => setFilter(NO_FILTER)}>
              {tr("Clear filters", "Effacer les filtres")}
            </button>
          ) : null}
          <div className="flex-1" />
          {(view === "board" || view === "focus") && (
            <button className={cx("btn btn-sm hidden md:inline-flex", dark ? "bg-white/15 text-white hover:bg-white/25" : "btn-secondary")} onClick={() => setHelp(true)} aria-label={tr("Shortcuts and tips", "Raccourcis et astuces")}>
              <span className="font-mono text-[14px]">⌘</span> <span className="hidden sm:inline">{tr("Shortcuts", "Raccourcis")}</span>
            </button>
          )}
          {view === "board" && <BoardMenu board={board} dark={dark} onOpen={(c) => setOpen({ board: board.id, card: c.id })} />}
        </div>
      )}

      <div key={view + board.id} style={{ animation: "fade 220ms both" }}>
        {view === "board" && !active && <TopThree boards={[board]} dark={dark} onOpen={(b, c) => setOpen({ board: b.id, card: c.id })} />}
        {view === "board" && <Kanban board={board} filter={filter} onOpen={(c) => setOpen({ board: board.id, card: c.id })} />}
        {view === "focus" && <FocusView boards={boards} board={board} filter={filter} onOpen={(b, c) => { if (b.id !== board.id) go({ b: b.id }); setOpen({ board: b.id, card: c.id }); }} />}
        {view === "calendar" && <CalendarView boards={boards} filter={filter} onOpen={(b, c) => setOpen({ board: b.id, card: c.id })} />}
        {view === "table" && <TableView board={board} filter={filter} onOpen={(c) => setOpen({ board: board.id, card: c.id })} />}
        {view === "notes" && <NotesWall />}
      </div>

      {openBoard && <CardSheet board={openBoard} cardId={open && open.board === openBoard.id ? open.card : null} onClose={() => setOpen(null)} />}
      <Shortcuts open={help} onClose={() => setHelp(false)} />
      <NewBoard
        open={newBoard}
        onClose={() => setNewBoard(false)}
        onCreate={(t) => {
          const b = createBoard(t);
          setNewBoard(false);
          go({ b: b.id, view: "board" });
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
function BoardSwitcher({ boards, current, onPick, onNew, dark }: { boards: Board[]; current: Board; onPick: (id: string) => void; onNew: () => void; dark: boolean }) {
  const { tr } = useT();
  const sorted = [...boards].sort((a, b) => Number(b.starred) - Number(a.starred) || a.createdAt.localeCompare(b.createdAt));
  return (
    <Popover
      width={300}
      label={tr("Your boards", "Vos tableaux")}
      trigger={({ toggle, open }) => (
        <button
          onClick={toggle}
          aria-expanded={open}
          className={cx("flex h-10 items-center gap-2 rounded-full pr-3 pl-1.5 text-[15.5px] font-semibold backdrop-blur-md transition-colors", dark ? "bg-white/15 text-white hover:bg-white/25" : "bg-white/80 shadow-[var(--shadow-1)] hover:bg-white")}
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[16px]">{current.emoji}</span>
          <span className="hidden sm:inline">{tr("Boards", "Tableaux")}</span>
          <span className="num rounded-full bg-black/10 px-1.5 text-[13.5px]">{boards.length}</span>
          <Icon name="chevronDown" size={17} />
        </button>
      )}
    >
      {(close) => (
        <div>
          <p className="eyebrow px-2.5 pt-1.5 pb-2">{tr("Your boards", "Vos tableaux")}</p>
          {sorted.map((b) => {
            const n = liveCards(b).length;
            return (
              <button
                key={b.id}
                onClick={() => {
                  onPick(b.id);
                  close();
                }}
                className={cx("flex w-full items-center gap-3 rounded-[10px] p-1.5 text-left hover:bg-linen", b.id === current.id && "bg-linen")}
              >
                <span className={cx("grid h-9 w-12 shrink-0 place-items-center rounded-[6px] text-[17px]", bgClass(b.bg))}>{b.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15.5px] font-semibold">{b.name}</span>
                  <span className="num block text-[13.5px] text-ink-3">{n} {n === 1 ? tr("card", "carte") : tr("cards", "cartes")}</span>
                </span>
                {b.starred && <Icon name="star" size={16} fill="currentColor" className="text-ochre" />}
              </button>
            );
          })}
          <div className="mt-1 border-t border-line pt-1">
            <MenuItem icon="plus" onClick={() => { close(); onNew(); }}>{tr("New board", "Nouveau tableau")}</MenuItem>
          </div>
        </div>
      )}
    </Popover>
  );
}

function FilterButton({ board, filter, setFilter, dark }: { board: Board; filter: CardFilter; setFilter: (f: CardFilter) => void; dark: boolean }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const n = filter.labels.length + filter.members.length + (filter.due !== "any" ? 1 : 0) + (filter.q ? 1 : 0) + filter.prio.length + (filter.waiting ? 1 : 0);
  const late = liveCards(board).filter((c) => dueState(c) === "late").length;
  return (
    <Popover
      width={320}
      label={tr("Filter cards", "Filtrer les cartes")}
      trigger={({ toggle, open }) => (
        <button onClick={toggle} aria-expanded={open} className={cx("btn btn-sm", dark ? "bg-white/15 text-white hover:bg-white/25" : "btn-secondary")}>
          <Icon name="filter" size={17} /> {tr("Filter", "Filtrer")}
          {n > 0 && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-clay-500 px-1 text-[13px] text-white">{n}</span>}
        </button>
      )}
    >
      <div className="p-2.5">
        <SearchInput value={filter.q} onChange={(q) => setFilter({ ...filter, q })} placeholder={tr("Search cards", "Chercher une carte")} />
        <p className="eyebrow mt-4 mb-2">{tr("Priority", "Priorité")}</p>
        <div className="flex flex-wrap gap-1.5">
          {PRIOS.map((p) => {
            const on = filter.prio.includes(p);
            return (
              <button
                key={p}
                aria-pressed={on}
                onClick={() => setFilter({ ...filter, prio: on ? filter.prio.filter((x) => x !== p) : [...filter.prio, p] })}
                className={cx("chip h-7 gap-1 px-2.5 text-[14px]", on && "ring-2 ring-ink")}
                style={{ background: PRIO[p].bg, color: PRIO[p].fg, boxShadow: "none" }}
              >
                <FlagGlyph p={p} /> {lang === "fr" ? PRIO[p].fr : PRIO[p].en}
              </button>
            );
          })}
          <button aria-pressed={!!filter.waiting} onClick={() => setFilter({ ...filter, waiting: !filter.waiting })} className={cx("chip h-7 gap-1 px-2.5 text-[14px]", filter.waiting && "ring-2 ring-ink")}>
            <Icon name="lock" size={14} /> {tr("Waiting on something", "En attente")}
          </button>
        </div>
        <p className="eyebrow mt-4 mb-2">{tr("Labels", "Étiquettes")}</p>
        <div className="flex flex-wrap gap-1.5">
          {board.labels.map((l) => {
            const on = filter.labels.includes(l.id);
            return (
              <button
                key={l.id}
                aria-pressed={on}
                onClick={() => setFilter({ ...filter, labels: on ? filter.labels.filter((x) => x !== l.id) : [...filter.labels, l.id] })}
                className={cx("chip h-7 px-2.5 text-[14px]", on && "ring-2 ring-ink")}
                style={{ background: LABEL_HEX[l.color].bg, color: LABEL_HEX[l.color].fg, boxShadow: "none" }}
              >
                {l.name}
              </button>
            );
          })}
        </div>
        <p className="eyebrow mt-4 mb-2">{tr("Assigned to", "Assigné à")}</p>
        <div className="flex gap-1.5">
          {s.travellers.map((t) => {
            const on = filter.members.includes(t.id);
            return (
              <button key={t.id} className="chip" aria-pressed={on} onClick={() => setFilter({ ...filter, members: on ? filter.members.filter((x) => x !== t.id) : [...filter.members, t.id] })}>
                {t.name}
              </button>
            );
          })}
        </div>
        <p className="eyebrow mt-4 mb-2">{tr("Due", "Échéance")}</p>
        <Segmented
          size="sm"
          full
          label={tr("Due", "Échéance")}
          value={filter.due}
          onChange={(due) => setFilter({ ...filter, due })}
          options={[
            { value: "any", label: tr("Any", "Tout") },
            { value: "late", label: tr(`Late${late ? ` (${late})` : ""}`, `Retard${late ? ` (${late})` : ""}`) },
            { value: "week", label: tr("This week", "7 jours") },
            { value: "none", label: tr("No date", "Sans date") },
          ]}
        />
      </div>
    </Popover>
  );
}

function BoardMenu({ board, dark, onOpen }: { board: Board; dark: boolean; onOpen: (c: BoardCard) => void }) {
  const { patchBoard, patchCard } = usePlanner();
  const { tr, lang } = useT();
  const [archived, setArchived] = useState(false);
  const [del, setDel] = useState(false);
  const arch = board.cards.filter((c) => c.archived && !c.deleted);
  return (
    <>
      <Popover
        align="end"
        width={312}
        label={tr("Background", "Fond")}
        trigger={({ toggle, open }) => (
          <button onClick={toggle} aria-expanded={open} className={cx("btn btn-sm", dark ? "bg-white/15 text-white hover:bg-white/25" : "btn-secondary")}>
            <span className={cx("h-4 w-4 rounded-[4px] ring-1 ring-black/10", bgClass(board.bg))} />
            {tr("Background", "Fond")}
          </button>
        )}
      >
        <div className="p-2">
          <p className="eyebrow px-0.5 pb-2">{tr("Board background", "Fond du tableau")}</p>
          <div className="grid grid-cols-4 gap-1.5">
            {BOARD_BGS.map((bg) => (
              <Tip key={bg} text={lang === "fr" ? BG_NAME[bg][1] : BG_NAME[bg][0]}>
                <button
                  aria-label={lang === "fr" ? BG_NAME[bg][1] : BG_NAME[bg][0]}
                  aria-pressed={board.bg === bg}
                  onClick={() => patchBoard(board.id, (b) => ({ ...b, bg }))}
                  className={cx("h-12 w-[66px] rounded-[8px] ring-1 ring-black/10 transition-transform active:scale-95", bgClass(bg), board.bg === bg && "ring-2 ring-ink ring-offset-2")}
                />
              </Tip>
            ))}
          </div>
        </div>
      </Popover>
      <Popover
        align="end"
        width={240}
        label={tr("Board menu", "Menu du tableau")}
        trigger={({ toggle, open }) => (
          <button onClick={toggle} aria-expanded={open} className={cx("icon-btn h-8 w-8", dark && "text-white hover:bg-white/15 hover:text-white")} aria-label={tr("Board menu", "Menu du tableau")}>
            <Icon name="dots" />
          </button>
        )}
      >
        {(close) => (
          <>
            <MenuItem icon="layers" onClick={() => { close(); setArchived(true); }}>
              {tr("Archived cards", "Cartes archivées")} {arch.length > 0 && <span className="num text-ink-3">({arch.length})</span>}
            </MenuItem>
            {board.id !== HONEYMOON_BOARD_ID && <MenuItem icon="trash" danger onClick={() => { close(); setDel(true); }}>{tr("Delete board", "Supprimer le tableau")}</MenuItem>}
          </>
        )}
      </Popover>
      <Modal open={archived} onClose={() => setArchived(false)} title={tr("Archived cards", "Cartes archivées")} size="sm">
        {!arch.length ? (
          <p className="text-[15.5px] text-ink-3">{tr("Nothing archived.", "Rien d'archivé.")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {arch.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-white px-3 py-2 shadow-[var(--shadow-1)]">
                <button className="min-w-0 flex-1 truncate text-left text-[15.5px]" onClick={() => { setArchived(false); onOpen(c); }}>{c.title}</button>
                <button className="btn btn-secondary btn-sm" onClick={() => patchCard(board.id, c.id, { archived: false })}>{tr("Restore", "Restaurer")}</button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      <Confirm
        open={del}
        onClose={() => setDel(false)}
        onConfirm={() => patchBoard(board.id, (b) => ({ ...b, deleted: true }))}
        title={tr(`Delete “${board.name}”?`, `Supprimer « ${board.name} » ?`)}
        body={tr("The board and its cards disappear for both of you.", "Le tableau et ses cartes disparaissent pour vous deux.")}
        confirmLabel={tr("Delete", "Supprimer")}
        cancelLabel={tr("Cancel", "Annuler")}
        danger
      />
    </>
  );
}

function NewBoard({ open, onClose, onCreate }: { open: boolean; onClose: () => void; onCreate: (t: TemplateId) => void }) {
  const { tr, lang } = useT();
  const L = (x: [string, string]) => (lang === "fr" ? x[1] : x[0]);
  return (
    <Modal open={open} onClose={onClose} title={tr("New board", "Nouveau tableau")} size="lg">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        {TEMPLATES.map((t) => (
          <button key={t} onClick={() => onCreate(t)} className="group overflow-hidden rounded-[var(--radius-md)] bg-white text-left shadow-[var(--shadow-1)] transition-shadow hover:shadow-[var(--shadow-2)] press">
            <div className={cx("flex h-[74px] items-end gap-1 p-2", bgClass(TPL[t].bg))}>
              {TPL[t].lists.slice(0, 4).map((l, i) => (
                <span key={i} className="flex-1 rounded-[3px] bg-ivory/85 transition-[height] duration-300 ease-[var(--ease-out)] group-hover:h-[56px]" style={{ height: 22 + ((i * 13) % 26) }} />
              ))}
            </div>
            <div className="p-3">
              <p className="text-[16px] font-semibold">{TPL[t].emoji} {L(TPL[t].name)}</p>
              <p className="mt-0.5 text-[14.5px] text-ink-3">{L(TPL[t].blurb)}</p>
            </div>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/** One glance: how far along, what's urgent, what's late, what's stuck. Each chip filters. */
function BoardPulse({ board, filter, setFilter, dark }: { board: Board; filter: CardFilter; setFilter: (f: CardFilter) => void; dark: boolean }) {
  const { tr } = useT();
  const prio = boardPriorities(board);
  const doneLists = new Set(board.lists.filter((l) => l.done).map((l) => l.id));
  const cards = liveCards(board);
  const done = cards.filter((c) => c.complete || doneLists.has(c.listId)).length;
  const open = cards.filter((c) => !c.complete && !doneLists.has(c.listId));
  const urgent = open.filter((c) => prio.get(c.id)?.p === 4).length;
  const late = open.filter((c) => dueState(c) === "late").length;
  const waiting = open.filter((c) => openBlockers(board, c).length).length;
  const pct = cards.length ? Math.round((done / cards.length) * 100) : 0;
  const chip = cx("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold backdrop-blur-md transition-colors", dark ? "bg-white/15 text-white hover:bg-white/25" : "bg-white/80 shadow-[var(--shadow-1)] hover:bg-white");
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={chip} title={tr(`${done} of ${cards.length} done`, `${done} sur ${cards.length} faites`)}>
        <span className="relative h-2 w-14 overflow-hidden rounded-full bg-black/15">
          <span className="absolute inset-y-0 left-0 rounded-full bg-sage-500 transition-[width] duration-700 ease-[var(--ease-out)]" style={{ width: `${pct}%` }} />
        </span>
        <span className="num">{pct}%</span>
      </span>
      {urgent > 0 && (
        <button className={cx(chip, filter.prio.includes(4) && "ring-2 ring-current")} onClick={() => setFilter({ ...filter, prio: filter.prio.includes(4) ? [] : [4] })}>
          <FlagGlyph p={4} white={dark} /> <span className="num">{urgent}</span> {tr("urgent", "urgent")}
        </button>
      )}
      {late > 0 && (
        <button className={cx(chip, filter.due === "late" && "ring-2 ring-current")} onClick={() => setFilter({ ...filter, due: filter.due === "late" ? "any" : "late" })}>
          <Icon name="clock" size={15} /> <span className="num">{late}</span> {tr("late", "en retard")}
        </button>
      )}
      {waiting > 0 && (
        <button className={cx(chip, filter.waiting && "ring-2 ring-current")} onClick={() => setFilter({ ...filter, waiting: !filter.waiting })}>
          <Icon name="lock" size={15} /> <span className="num">{waiting}</span> {tr("waiting", "en attente")}
        </button>
      )}
    </div>
  );
}

function Shortcuts({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { tr, lang } = useT();
  const Key = ({ k }: { k: string }) => <kbd className="inline-grid h-7 min-w-7 place-items-center rounded-[6px] border border-line bg-white px-1.5 font-mono text-[13.5px] font-semibold shadow-[0_1px_0_var(--color-line)]">{k}</kbd>;
  return (
    <Modal open={open} onClose={onClose} title={tr("Shortcuts and tricks", "Raccourcis et astuces")} size="md">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <p className="eyebrow mb-2">{tr("Point at a card, then press", "Survolez une carte, puis tapez")}</p>
          <ul className="flex flex-col gap-1.5">
            {SHORTCUTS.map((x) => (
              <li key={x.keys} className="flex items-center gap-2.5 text-[15px]"><Key k={x.keys} /> {lang === "fr" ? x.fr : x.en}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-2">{tr("Type a whole card in one line", "Une carte entière en une ligne")}</p>
          <p className="mb-2 rounded-[var(--radius-sm)] bg-linen px-3 py-2 font-mono text-[14px]">{tr("Book the riad !! @sarah #stay 12/03 400€", "Réserver le riad !! @sarah #héb 12/03 400€")}</p>
          <ul className="flex flex-col gap-1.5 text-[14.5px] text-ink-2">
            <li><Key k="!" /> <Key k="!!" /> <Key k="!!!" /> {tr("medium, high, urgent (or !urgent, !low)", "moyenne, haute, urgente (ou !urgent, !basse)")}</li>
            <li><Key k="@" /> {tr("who does it", "qui s'en occupe")}</li>
            <li><Key k="#" /> {tr("a label", "une étiquette")}</li>
            <li><Key k="12/03" /> <Key k={tr("tomorrow", "demain")} /> <Key k="+2w" /> {tr("due date", "échéance")}</li>
            <li><Key k="400€" /> {tr("cost", "coût")}</li>
          </ul>
        </div>
      </div>
      <div className="mt-6 rounded-[var(--radius-md)] bg-sage-50 p-4 text-[15px] text-ink-2">
        <p className="mb-1 font-semibold text-ink">{tr("How priority moves here", "Comment la priorité bouge ici")}</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>{tr("Lists sort themselves: urgent on top, then by date.", "Les listes se trient seules : l'urgent en haut, puis par date.")}</li>
          <li>{tr("Drag a card up or down and its priority follows where you drop it.", "Glissez une carte plus haut ou plus bas : sa priorité suit.")}</li>
          <li>{tr("As a date gets close, the card climbs on its own (3 weeks → medium, 1 week → high, 2 days → urgent).", "Quand une date approche, la carte monte seule (3 semaines → moyenne, 1 semaine → haute, 2 jours → urgente).")}</li>
          <li>{tr("If an important card is waiting on another, that one climbs too.", "Si une carte importante en attend une autre, celle-ci monte aussi.")}</li>
        </ul>
      </div>
    </Modal>
  );
}
