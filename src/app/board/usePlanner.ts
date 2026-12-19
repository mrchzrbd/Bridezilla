"use client";

import { useCallback } from "react";
import { useStore } from "@/lib/store";
import { uid } from "@/lib/model";
import {
  boardFromTemplate,
  liveCards,
  type Board,
  type BoardCard,
  type BoardList,
  type Memo,
  type TemplateId,
} from "@/lib/boards";

const now = () => new Date().toISOString();

/** Every change to the Planner goes through here, so timestamps stay right for syncing. */
export function usePlanner() {
  const { s, update, me, lang } = useStore();
  const meId = me?.id ?? "";

  const boards = s.boards.filter((b) => !b.deleted);

  const patchBoard = useCallback(
    (id: string, fn: (b: Board) => Board, log?: { en: string; fr: string }) =>
      update((p) => ({ ...p, boards: p.boards.map((b) => (b.id === id ? { ...fn(b), updatedAt: now() } : b)) }), log),
    [update],
  );

  const createBoard = useCallback(
    (tpl: TemplateId, id?: string) => {
      const b = boardFromTemplate(tpl, lang, meId, s.trip.start, id);
      update((p) => (p.boards.some((x) => x.id === b.id) ? p : { ...p, boards: [...p.boards, b] }), id ? undefined : { en: `created the board “${b.name}”`, fr: `a créé le tableau « ${b.name} »` });
      return b;
    },
    [lang, meId, s.trip.start, update],
  );

  const patchCard = useCallback(
    (boardId: string, cardId: string, patch: Partial<BoardCard>) =>
      patchBoard(boardId, (b) => ({ ...b, cards: b.cards.map((c) => (c.id === cardId ? { ...c, ...patch, updatedAt: now() } : c)) })),
    [patchBoard],
  );

  const addCard = useCallback(
    (boardId: string, listId: string, title: string, extra: Partial<BoardCard> = {}) => {
      const id = uid();
      patchBoard(
        boardId,
        (b) => {
          const order = Math.max(-1, ...liveCards(b, listId).map((c) => c.order)) + 1;
          const card: BoardCard = { id, listId, order, title, labels: [], members: [], checklist: [], comments: [], votes: [], createdBy: meId, updatedAt: now(), ...extra };
          return { ...b, cards: [...b.cards, card] };
        },
        { en: `added “${title}” to the Planner`, fr: `a ajouté « ${title} » au planner` },
      );
      return id;
    },
    [patchBoard, meId],
  );

  /** Move a card to a list, before another card (or at the end). Returns true when it lands in a "done" list. */
  const moveCard = useCallback(
    (boardId: string, cardId: string, listId: string, beforeId?: string | null, extra: Partial<BoardCard> = {}) => {
      const cur = s.boards.find((b) => b.id === boardId);
      const from = cur?.cards.find((c) => c.id === cardId)?.listId;
      const landedDone = !!cur?.lists.find((l) => l.id === listId)?.done && from !== listId;
      patchBoard(boardId, (b) => {
        const card = b.cards.find((c) => c.id === cardId);
        if (!card) return b;
        const target = liveCards(b, listId).filter((c) => c.id !== cardId);
        const idx = beforeId ? target.findIndex((c) => c.id === beforeId) : -1;
        const ordered = [...target];
        ordered.splice(idx < 0 ? ordered.length : idx, 0, card);
        const list = b.lists.find((l) => l.id === listId);
        const t = now();
        const orders = new Map(ordered.map((c, i) => [c.id, i]));
        return {
          ...b,
          cards: b.cards.map((c) =>
            c.id === cardId
              ? { ...c, ...extra, listId, order: orders.get(c.id)!, complete: list?.done ? true : c.complete, updatedAt: t }
              : orders.has(c.id) && orders.get(c.id) !== c.order
                ? { ...c, order: orders.get(c.id)!, updatedAt: t }
                : c,
          ),
        };
      });
      return landedDone;
    },
    [patchBoard, s.boards],
  );

  const addList = useCallback(
    (boardId: string, name: string) =>
      patchBoard(boardId, (b) => ({ ...b, lists: [...b.lists, { id: uid(), name, order: Math.max(-1, ...b.lists.map((l) => l.order)) + 1, updatedAt: now() }] })),
    [patchBoard],
  );
  const patchList = useCallback(
    (boardId: string, listId: string, patch: Partial<BoardList>) =>
      patchBoard(boardId, (b) => ({ ...b, lists: b.lists.map((l) => (l.id === listId ? { ...l, ...patch, updatedAt: now() } : l)) })),
    [patchBoard],
  );

  const duplicateCard = useCallback(
    (boardId: string, cardId: string) => {
      const id = uid();
      patchBoard(boardId, (b) => {
        const c = b.cards.find((x) => x.id === cardId);
        if (!c) return b;
        const copy: BoardCard = { ...c, id, title: c.title + (lang === "fr" ? " (copie)" : " (copy)"), order: c.order + 0.5, comments: [], votes: [], complete: false, checklist: c.checklist.map((x) => ({ ...x, id: uid(), done: false })), createdBy: meId, updatedAt: now() };
        return { ...b, cards: [...b.cards, copy] };
      });
      return id;
    },
    [patchBoard, meId, lang],
  );

  /* ---------- notes wall ---------- */
  const memos = s.memos.filter((m) => !m.deleted).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const addMemo = useCallback(
    (m: Partial<Memo> = {}) => {
      const id = uid();
      update((p) => ({
        ...p,
        memos: [{ id, text: "", color: "butter", pinned: false, who: meId, tilt: Math.round((Math.random() - 0.5) * 4 * 10) / 10, updatedAt: now(), ...m }, ...p.memos],
      }));
      return id;
    },
    [update, meId],
  );
  const patchMemo = useCallback(
    (id: string, patch: Partial<Memo>) => update((p) => ({ ...p, memos: p.memos.map((m) => (m.id === id ? { ...m, ...patch, updatedAt: now() } : m)) })),
    [update],
  );

  return { boards, patchBoard, createBoard, patchCard, addCard, moveCard, duplicateCard, addList, patchList, memos, addMemo, patchMemo, meId };
}
