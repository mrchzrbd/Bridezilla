"use client";

import { useCallback } from "react";
import { ALL, BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { heroOf } from "@/lib/live";
import type { GamesMine } from "@/lib/model";
import { useStore } from "@/lib/store";
import { rankForYou } from "@/lib/suggest";
import { Icon } from "@/components/Icon";

/** My game record, my partner's, and a way to save mine. Each partner only writes their own entry, so nothing collides when syncing. */
export function useGames() {
  const { s, me, partner, update } = useStore();
  const mine: GamesMine = (me && s.games?.[me.id]) || { updatedAt: "" };
  const theirs: GamesMine | null = (partner && s.games?.[partner.id]) || null;
  const save = useCallback(
    (fn: (g: GamesMine) => Partial<GamesMine>, log?: { en: string; fr: string }) => {
      if (!me) return;
      update((p) => {
        const cur: GamesMine = p.games?.[me.id] ?? { updatedAt: "" };
        return { ...p, games: { ...(p.games ?? {}), [me.id]: { ...cur, ...fn(cur), updatedAt: new Date().toISOString() } } };
      }, log);
    },
    [me, update],
  );
  return { mine, theirs, save, me, partner };
}

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Places with a curated photo, so picture games never show a blank card. */
export const PHOTOGENIC: Destination[] = ALL.filter((d) => !d.trip && !!heroOf(d));

/**
 * The places the couple cares about, best first: matches, then either one's yes,
 * then the "for you" picks. Used to seed the bracket and the wheel.
 */
export function usePool() {
  const { s, me, lang } = useStore();
  const ids = Object.keys(s.hearts).filter((id) => BY_ID[id]);
  const matches = ids.filter((id) => (s.hearts[id] ?? []).length >= 2);
  const hearts = ids.filter((id) => !matches.includes(id));
  const vetoed = new Set(Object.values(s.vetoes).flat());
  const picks = rankForYou(s, me?.id ?? null, lang)
    .picks.map((p) => p.d.id)
    .filter((id) => !ids.includes(id) && !vetoed.has(id) && !(me && (s.passes[id] ?? []).includes(me.id)));
  return {
    matches: matches.filter((id) => !vetoed.has(id)).map((id) => BY_ID[id]),
    hearts: hearts.filter((id) => !vetoed.has(id)).map((id) => BY_ID[id]),
    picks: picks.map((id) => BY_ID[id]),
  };
}

export function GameHeader({ title, sub, onBack, right }: { title: string; sub?: string; onBack: () => void; right?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <button className="icon-btn mt-1 h-10 w-10 shrink-0" onClick={onBack} aria-label="Back">
        <Icon name="arrowLeft" />
      </button>
      <div className="min-w-0 flex-1">
        <h2 className="display text-[28px] leading-tight md:text-[34px]">{title}</h2>
        {sub && <p className="mt-1 text-[15.5px] text-ink-3">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className="h-full rounded-full bg-clay-500 transition-[width] duration-500 ease-[var(--ease-out)]" style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}
