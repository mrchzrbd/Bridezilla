"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { MONTHS_LONG, fmtDate, useT } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { AvatarGroup, Empty, Pagination, cx } from "@/components/ui";
import { LABEL_HEX, MEMO_COLORS, MEMO_HEX, dueState, liveCards, liveLists, type Board, type BoardCard, type Memo } from "@/lib/boards";
import { FlagGlyph, matches, type CardFilter } from "./Kanban";
import { PRIO, boardPriorities, eff } from "@/lib/priority";
import { usePlanner } from "./usePlanner";

/* ------------------------------------------------------------------ */
/*  Calendar: every card with a date, plus the wedding and the trip     */
/* ------------------------------------------------------------------ */
export function CalendarView({ boards, filter, onOpen }: { boards: Board[]; filter: CardFilter; onOpen: (b: Board, c: BoardCard) => void }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const today = new Date();
  const firstDue = boards.flatMap((b) => liveCards(b)).map((c) => c.due).filter(Boolean).sort()[0];
  const [cursor, setCursor] = useState(() => {
    const d = firstDue && firstDue > today.toISOString().slice(0, 10) ? new Date(firstDue + "T12:00:00") : today;
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const byDay = useMemo(() => {
    const map = new Map<string, { b: Board; c: BoardCard }[]>();
    for (const b of boards) for (const c of liveCards(b)) if (c.due && matches(c, filter)) map.set(c.due, [...(map.get(c.due) ?? []), { b, c }]);
    return map;
  }, [boards, filter]);

  const first = new Date(cursor.y, cursor.m, 1);
  const offset = (first.getDay() + 6) % 7; // Monday first
  const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => i - offset + 1);
  const iso = (d: number) => `${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const todayIso = today.toISOString().slice(0, 10);
  const end = s.trip.start ? new Date(new Date(s.trip.start + "T12:00:00").getTime() + s.trip.nights * 86400000).toISOString().slice(0, 10) : null;
  const shift = (n: number) => setCursor(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));
  const wd = lang === "fr" ? ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="mx-4 mb-8 rounded-[var(--radius-lg)] bg-ivory p-3 text-ink md:mx-6 md:p-5">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="display flex-1 text-[24px] capitalize">
          {MONTHS_LONG[lang][cursor.m]} <span className="text-ink-3">{cursor.y}</span>
        </h2>
        <button className="btn btn-ghost btn-sm" onClick={() => setCursor({ y: today.getFullYear(), m: today.getMonth() })}>{tr("Today", "Aujourd'hui")}</button>
        <button className="icon-btn" onClick={() => shift(-1)} aria-label={tr("Previous month", "Mois précédent")}><Icon name="chevronLeft" /></button>
        <button className="icon-btn" onClick={() => shift(1)} aria-label={tr("Next month", "Mois suivant")}><Icon name="chevronRight" /></button>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-[var(--radius-sm)] bg-line">
        {wd.map((d) => (
          <div key={d} className="bg-linen px-2 py-1.5 text-[13px] font-semibold tracking-wide text-ink-3 uppercase">{d}</div>
        ))}
        {cells.map((d, i) => {
          if (d < 1 || d > days) return <div key={i} className="min-h-[92px] bg-linen/50" />;
          const k = iso(d);
          const items = byDay.get(k) ?? [];
          const wedding = k === s.wedding.date;
          const trip = s.trip.start && end && k >= s.trip.start && k <= end;
          return (
            <div key={i} className={cx("min-h-[92px] bg-white p-1.5", trip && "bg-sage-50")}>
              <div className="mb-1 flex items-center gap-1">
                <span className={cx("num grid h-6 min-w-6 place-items-center rounded-full px-1 text-[14px]", k === todayIso ? "bg-clay-500 font-semibold text-white" : "text-ink-2")}>{d}</span>
                {wedding && <span className="truncate text-[13px] font-semibold text-clay-600">💍 {tr("Wedding", "Mariage")}</span>}
                {trip && k === s.trip.start && <span className="truncate text-[13px] font-semibold text-sage-700">✈ {tr("Off we go", "Départ")}</span>}
              </div>
              <div className="flex flex-col gap-1">
                {items.slice(0, 3).map(({ b, c }) => {
                  const l = c.labels[0] ? b.labels.find((x) => x.id === c.labels[0]) : null;
                  const st = dueState(c);
                  return (
                    <button
                      key={c.id}
                      onClick={() => onOpen(b, c)}
                      className={cx("truncate rounded-[4px] px-1.5 py-0.5 text-left text-[13.5px] font-medium", st === "done" && "line-through opacity-60")}
                      style={{ background: l ? LABEL_HEX[l.color].bg : "var(--color-linen)", color: l ? LABEL_HEX[l.color].fg : undefined, borderLeft: (c.priority ?? 0) >= 3 && !c.complete ? `3px solid ${PRIO[c.priority as 3 | 4].solid}` : undefined }}
                      title={`${b.emoji} ${b.name} · ${c.title}`}
                    >
                      {c.title}
                    </button>
                  );
                })}
                {items.length > 3 && <span className="px-1 text-[13px] font-semibold text-ink-3">+{items.length - 3}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Table: everything in one sortable list                             */
/* ------------------------------------------------------------------ */
type Sort = "prio" | "due" | "title" | "list";
export function TableView({ board, filter, onOpen }: { board: Board; filter: CardFilter; onOpen: (c: BoardCard) => void }) {
  const { s } = useStore();
  const { tr, lang } = useT();
  const [sort, setSort] = useState<Sort>("prio");
  const prio = useMemo(() => boardPriorities(board), [board]);
  const [page, setPage] = useState(1);
  const lists = liveLists(board);
  const rows = liveCards(board)
    .filter((c) => matches(c, filter, prio, board))
    .sort((a, b) =>
      sort === "prio"
        ? Number(!!a.complete) - Number(!!b.complete) || eff(prio, b.id).p - eff(prio, a.id).p || (a.due ?? "9").localeCompare(b.due ?? "9")
        : sort === "title" ? a.title.localeCompare(b.title) : sort === "list" ? lists.findIndex((l) => l.id === a.listId) - lists.findIndex((l) => l.id === b.listId) : (a.due ?? "9").localeCompare(b.due ?? "9"),
    );
  const per = 12;
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const shown = rows.slice((page - 1) * per, page * per);
  const H = ({ k, children }: { k: Sort; children: string }) => (
    <th className="px-3 py-2 text-left">
      <button onClick={() => setSort(k)} className={cx("inline-flex items-center gap-1 text-[13.5px] font-semibold tracking-wide uppercase", sort === k ? "text-ink" : "text-ink-3 hover:text-ink")}>
        {children} {sort === k && <Icon name="chevronDown" size={15} />}
      </button>
    </th>
  );
  if (!rows.length) return <div className="mx-4 md:mx-6"><Empty icon="list" title={tr("Nothing matches", "Aucun résultat")} body={tr("Clear the filters to see every card.", "Retirez les filtres pour tout voir.")} /></div>;
  return (
    <div className="mx-4 mb-8 overflow-hidden rounded-[var(--radius-lg)] bg-ivory text-ink md:mx-6">
      <div className="scroll-x">
        <table className="w-full min-w-[800px] text-[15.5px]">
          <thead className="border-b border-line bg-linen/60">
            <tr>
              <H k="prio">{tr("Priority", "Priorité")}</H>
              <H k="title">{tr("Card", "Carte")}</H>
              <H k="list">{tr("List", "Liste")}</H>
              <th className="px-3 py-2 text-left text-[13.5px] font-semibold tracking-wide text-ink-3 uppercase">{tr("Labels", "Étiquettes")}</th>
              <H k="due">{tr("Due", "Échéance")}</H>
              <th className="px-3 py-2 text-left text-[13.5px] font-semibold tracking-wide text-ink-3 uppercase">{tr("Who", "Qui")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => {
              const st = dueState(c);
              const people = c.members.map((id) => s.travellers.find((t) => t.id === id)).filter(Boolean);
              return (
                <tr key={c.id} onClick={() => onOpen(c)} className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-white">
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {(() => {
                      const e = eff(prio, c.id);
                      return e.p > 0 && !c.complete ? (
                        <span className="inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 text-[13.5px] font-semibold" style={{ background: PRIO[e.p].bg, color: PRIO[e.p].fg }}>
                          <FlagGlyph p={e.p} /> {lang === "fr" ? PRIO[e.p].fr : PRIO[e.p].en}
                          {e.why && <span aria-label={tr("rose on its own", "montée toute seule")}>↑</span>}
                        </span>
                      ) : (
                        <span className="text-ink-3">—</span>
                      );
                    })()}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={cx("font-medium", c.complete && "text-ink-3 line-through")}>{c.title}</span>
                    {c.checklist.length > 0 && <span className="num ml-2 text-[13.5px] text-ink-3">{c.checklist.filter((x) => x.done).length}/{c.checklist.length}</span>}
                  </td>
                  <td className="px-3 py-2.5 text-ink-2">{lists.find((l) => l.id === c.listId)?.name}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {c.labels.map((id) => {
                        const l = board.labels.find((x) => x.id === id);
                        return l ? <span key={id} className="badge" style={{ background: LABEL_HEX[l.color].bg, color: LABEL_HEX[l.color].fg }}>{l.name}</span> : null;
                      })}
                    </div>
                  </td>
                  <td className={cx("num px-3 py-2.5 whitespace-nowrap", st === "late" ? "font-semibold text-brick" : "text-ink-2")}>
                    {c.due ? (st === "late" ? tr("Late · ", "Retard · ") : "") + fmtDate(c.due, lang, { day: "numeric", month: "short", year: "numeric" }) : "—"}
                  </td>
                  <td className="px-3 py-2.5">{people.length > 0 && <AvatarGroup size={22} people={people.map((t) => ({ name: t!.name, tone: t!.id === s.travellers[0]?.id ? "clay" : "sage" }))} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && <div className="pb-4"><Pagination page={page} pages={pages} onChange={setPage} label={(p, n) => tr(`Page ${p} of ${n}`, `Page ${p} sur ${n}`)} /></div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Notes wall: sticky notes, pinned first                             */
/* ------------------------------------------------------------------ */
export function NotesWall() {
  const { memos, addMemo, patchMemo } = usePlanner();
  const { s, toast } = useStore();
  const { tr, lang } = useT();
  const [q, setQ] = useState("");
  const shown = memos.filter((m) => !q || m.text.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="px-4 pb-10 md:px-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button className="btn btn-accent" onClick={() => addMemo({ color: MEMO_COLORS[memos.length % MEMO_COLORS.length] })}>
          <Icon name="plus" /> {tr("New note", "Nouvelle note")}
        </button>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Search notes", "Chercher")} className="field h-10 max-w-[220px] bg-white/90" aria-label={tr("Search notes", "Chercher dans les notes")} />
      </div>
      {!memos.length ? (
        <Empty
          icon="edit"
          title={tr("A wall for everything else", "Un mur pour tout le reste")}
          body={tr("Door codes, a toast idea, the name of that wine. Pin what matters.", "Codes de porte, une idée de discours, le nom de ce vin. Épinglez l'important.")}
          action={<button className="btn btn-primary" onClick={() => addMemo()}><Icon name="plus" /> {tr("First note", "Première note")}</button>}
        />
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
          {shown.map((m) => (
            <Sticky
              key={m.id}
              m={m}
              author={s.travellers.find((t) => t.id === m.who)?.name}
              lang={lang}
              onChange={(p) => patchMemo(m.id, p)}
              onDelete={() => {
                patchMemo(m.id, { deleted: true });
                toast({ text: tr("Note deleted", "Note supprimée"), action: { label: tr("Undo", "Annuler"), run: () => patchMemo(m.id, { deleted: false }) } });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Sticky({ m, author, onChange, onDelete, lang }: { m: Memo; author?: string; onChange: (p: Partial<Memo>) => void; onDelete: () => void; lang: "en" | "fr" }) {
  const { tr } = useT();
  return (
    <div
      className="group relative mb-4 break-inside-avoid rounded-[4px] p-4 pt-5 shadow-[0_1px_1px_rgb(30_34_25/0.08),0_10px_20px_-14px_rgb(30_34_25/0.5)] transition-transform duration-200 hover:rotate-0"
      style={{ background: MEMO_HEX[m.color], transform: `rotate(${m.tilt}deg)`, animation: "pop 320ms var(--ease-spring) both" }}
    >
      {m.pinned && <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-clay-500 shadow-[0_2px_3px_rgb(0_0_0/0.3)]" aria-label={tr("Pinned", "Épinglée")} />}
      <textarea
        defaultValue={m.text}
        autoFocus={!m.text}
        placeholder={tr("Write anything…", "Écrivez ce que vous voulez…")}
        onBlur={(e) => e.target.value !== m.text && onChange({ text: e.target.value })}
        className="w-full resize-none bg-transparent text-[16px] leading-relaxed text-ink [field-sizing:content] placeholder:text-ink/40 focus:outline-none"
        style={{ fontFamily: "var(--font-display)", minHeight: 72 }}
      />
      <div className="mt-2 flex items-center gap-1 text-[13px] text-ink/55">
        <span className="flex-1 truncate">{author}{author ? " · " : ""}{fmtDate(m.updatedAt, lang, { day: "numeric", month: "short" })}</span>
        <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          {MEMO_COLORS.map((k) => (
            <button key={k} onClick={() => onChange({ color: k })} aria-label={k} className={cx("h-4 w-4 rounded-full ring-1 ring-ink/15", m.color === k && "ring-2 ring-ink/60")} style={{ background: MEMO_HEX[k] }} />
          ))}
          <button className="ml-1 grid h-7 w-7 place-items-center rounded-full hover:bg-ink/8" onClick={() => onChange({ pinned: !m.pinned })} aria-label={m.pinned ? tr("Unpin", "Désépingler") : tr("Pin", "Épingler")}>
            <Icon name="pin" size={16} />
          </button>
          <button className="grid h-7 w-7 place-items-center rounded-full hover:bg-ink/8" onClick={onDelete} aria-label={tr("Delete", "Supprimer")}>
            <Icon name="trash" size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
