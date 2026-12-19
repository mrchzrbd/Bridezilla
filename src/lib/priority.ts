import type { Board, BoardCard, BoardList } from "./boards";

/* ------------------------------------------------------------------ */
/*  Priority that actually moves.                                      */
/*                                                                     */
/*  In Trello a "priority" is just a coloured label: it never changes  */
/*  and it never moves a card. Here every card has a priority the two  */
/*  of you set, plus an *effective* priority that rises on its own:    */
/*   - as the due date gets close (unless auto is turned off)          */
/*   - when a more important card is waiting on it                     */
/*  Lists sort themselves by that effective priority, so cards climb   */
/*  to the top by themselves, and dragging a card up or down a list    */
/*  changes its priority to match where you dropped it.               */
/* ------------------------------------------------------------------ */

export type Prio = 0 | 1 | 2 | 3 | 4;
export const PRIOS: Prio[] = [4, 3, 2, 1, 0];

export const PRIO: Record<Prio, { en: string; fr: string; short: [string, string]; solid: string; bg: string; fg: string }> = {
  4: { en: "Urgent", fr: "Urgent", short: ["Urgent", "Urgent"], solid: "#a63d2f", bg: "#f8e6e2", fg: "#7a2a20" },
  3: { en: "High", fr: "Haute", short: ["High", "Haute"], solid: "#c2643c", bg: "#f6e0d3", fg: "#5f3020" },
  2: { en: "Medium", fr: "Moyenne", short: ["Med", "Moy."], solid: "#b7862c", bg: "#f8f0de", fg: "#6e4f12" },
  1: { en: "Low", fr: "Basse", short: ["Low", "Basse"], solid: "#4f86a3", bg: "#dfeaf0", fg: "#24485a" },
  0: { en: "No priority", fr: "Sans priorité", short: ["—", "—"], solid: "#a9a69c", bg: "#efede7", fg: "#5d5a52" },
};

export type ListSort = "priority" | "due" | "manual";
/** Lists sort by priority unless you say otherwise; the "done" list keeps your own order. */
export const listSort = (l: Pick<BoardList, "sort" | "done">): ListSort => l.sort ?? (l.done ? "manual" : "priority");

export function daysUntil(iso: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(iso + "T00:00:00").getTime() - today.getTime()) / 86400000);
}

/** How high the calendar alone pushes a card. */
export function dueBoost(c: Pick<BoardCard, "due" | "complete">): Prio {
  if (!c.due || c.complete) return 0;
  const d = daysUntil(c.due);
  if (d <= 2) return 4;
  if (d <= 7) return 3;
  if (d <= 21) return 2;
  return 0;
}

export type PrioWhy = { kind: "due"; days: number } | { kind: "blocks"; title: string } | null;
export interface EffPrio {
  p: Prio;
  set: Prio;
  why: PrioWhy;
}

const isDone = (b: Board, c: BoardCard) => !!c.complete || !!b.lists.find((l) => l.id === c.listId)?.done;

/**
 * Effective priority for every live card of a board, in one pass.
 * Blocking is followed a few levels deep (and is safe against loops).
 */
export function boardPriorities(b: Board): Map<string, EffPrio> {
  const cards = b.cards.filter((c) => !c.deleted && !c.archived);
  const out = new Map<string, EffPrio>();
  for (const c of cards) {
    const set = (c.priority ?? 0) as Prio;
    if (isDone(b, c)) {
      out.set(c.id, { p: set, set, why: null });
      continue;
    }
    const boost = c.autoPrio === false ? 0 : dueBoost(c);
    out.set(c.id, boost > set ? { p: boost, set, why: { kind: "due", days: c.due ? daysUntil(c.due) : 0 } } : { p: set, set, why: null });
  }
  // a card inherits the priority of what is waiting on it
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const c of cards) {
      if (!c.blockedBy?.length || isDone(b, c)) continue;
      const mine = out.get(c.id)!;
      for (const bid of c.blockedBy) {
        const blocker = cards.find((x) => x.id === bid);
        if (!blocker || isDone(b, blocker)) continue;
        const theirs = out.get(bid)!;
        if (mine.p > theirs.p) {
          out.set(bid, { ...theirs, p: mine.p, why: { kind: "blocks", title: c.title } });
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return out;
}

export const eff = (map: Map<string, EffPrio>, id: string): EffPrio => map.get(id) ?? { p: 0, set: 0, why: null };

/** Open blockers of a card (cards it is waiting on that aren't done yet). */
export function openBlockers(b: Board, c: BoardCard) {
  return (c.blockedBy ?? []).map((id) => b.cards.find((x) => x.id === id && !x.deleted)).filter((x): x is BoardCard => !!x && !isDone(b, x));
}

/** A list's cards in the order they should show. */
export function sortCards(cards: BoardCard[], sort: ListSort, map: Map<string, EffPrio>) {
  if (sort === "manual") return cards;
  const due = (c: BoardCard) => (c.complete ? "9999" : (c.due ?? "9998"));
  return [...cards].sort((a, b) => {
    if (sort === "priority") {
      const d = eff(map, b.id).p - eff(map, a.id).p;
      if (d) return d;
    }
    return due(a).localeCompare(due(b)) || a.order - b.order;
  });
}

/** Score used by the "Do these first" strip: priority, then how close the date is. */
export function focusScore(e: EffPrio, c: BoardCard) {
  const d = c.due ? daysUntil(c.due) : 999;
  return e.p * 1000 - Math.min(d, 999);
}
