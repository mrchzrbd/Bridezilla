"use client";

import { useEffect, useState } from "react";
import { Icon, type IconName } from "./Icon";
import { Sheet } from "./ui";
import { useStore } from "@/lib/store";
import { DEFAULT_SEGMENTS } from "@/lib/defaults";
import { ENERGY, clockAdd, uid, type Segment } from "@/lib/model";

const ICONS: IconName[] = ["ring", "sun", "sparkle", "fork", "heart", "gift", "music", "users", "bolt", "moon", "disc", "star", "camera", "clock"];

/** Rename, re-time, reorder, add and remove the moments of the day. */
export function RunOfShowEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { space, update, toast } = useStore();
  const [rows, setRows] = useState<Segment[]>(space.segments);
  useEffect(() => {
    if (open) setRows(space.segments);
  }, [open, space.segments]);

  const set = (i: number, patch: Partial<Segment>) => setRows((r) => r.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: number) =>
    setRows((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const n = [...r];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const used = (id: string) => space.items.filter((i) => i.segment === id).length;

  const save = () => {
    const clean = rows.filter((r) => r.name.trim()).map((r) => ({ ...r, name: r.name.trim(), minutes: Math.max(1, Math.round(r.minutes) || 1) }));
    const ids = new Set(clean.map((r) => r.id));
    const orphan = space.items.filter((i) => !ids.has(i.segment)).length;
    update((s) => {
      const fallback = clean[0]?.id;
      return { ...s, segments: clean, items: s.items.map((i) => (ids.has(i.segment) || !fallback ? i : { ...i, segment: fallback, status: "maybe" as const })) };
    }, "edited the run of show");
    if (orphan) toast(`${orphan} songs from removed moments moved to ${clean[0]?.name} as “maybe”`);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title="Moments of the day"
      subtitle="Times and lengths drive how full each set looks. Keep them close to the real schedule."
      footer={
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost btn-sm" onClick={() => setRows(DEFAULT_SEGMENTS.map((d) => rows.find((r) => r.id === d.id) ?? d))}>
            Restore missing defaults
          </button>
          <span className="flex-1" />
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save}>
            Save
          </button>
        </div>
      }
    >
      <ol className="grid gap-2.5">
        {rows.map((s, i) => (
          <li key={s.id} className="card p-3">
            <div className="flex items-center gap-2">
              <select className="field !h-10 !w-14 !px-2" value={s.icon} onChange={(e) => set(i, { icon: e.target.value })} aria-label="Icon">
                {ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
              <Icon name={s.icon as IconName} className="-ml-1 shrink-0 text-ink-3" />
              <input className="field !h-10 flex-1 font-semibold" value={s.name} onChange={(e) => set(i, { name: e.target.value })} aria-label="Name" />
              <button className="icon-btn h-9 w-9" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                <Icon name="chevronDown" className="rotate-180" />
              </button>
              <button className="icon-btn h-9 w-9" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down">
                <Icon name="chevronDown" />
              </button>
              <button
                className="icon-btn h-9 w-9 hover:!text-brick"
                onClick={() => setRows((r) => r.filter((_, k) => k !== i))}
                aria-label={`Remove ${s.name}`}
                title={used(s.id) ? `${used(s.id)} songs will move to the first moment` : "Remove"}
              >
                <Icon name="trash" size={16} />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="text-[13px] text-ink-3">
                Starts
                <input type="time" className="field !h-10 mt-1" value={s.start} onChange={(e) => set(i, { start: e.target.value })} />
              </label>
              <label className="text-[13px] text-ink-3">
                Minutes <span className="text-ink-3/70">(ends {clockAdd(s.start, s.minutes)})</span>
                <input type="number" min={1} max={600} className="field !h-10 mt-1" value={s.minutes} onChange={(e) => set(i, { minutes: Number(e.target.value) })} />
              </label>
              <label className="text-[13px] text-ink-3">
                Energy from
                <select className="field !h-10 mt-1" value={s.energy[0]} onChange={(e) => set(i, { energy: [Number(e.target.value), Math.max(Number(e.target.value), s.energy[1])] })}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} · {ENERGY[n]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[13px] text-ink-3">
                to
                <select className="field !h-10 mt-1" value={s.energy[1]} onChange={(e) => set(i, { energy: [Math.min(s.energy[0], Number(e.target.value)), Number(e.target.value)] })}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} · {ENERGY[n]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <textarea className="field mt-2 !min-h-[60px] text-[14.5px]" value={s.mood} onChange={(e) => set(i, { mood: e.target.value })} placeholder="The mood, for everyone adding songs" />
          </li>
        ))}
      </ol>
      <button
        className="btn btn-secondary mt-3 w-full"
        onClick={() => {
          const last = rows[rows.length - 1];
          setRows((r) => [...r, { id: uid(), name: "New moment", start: last ? clockAdd(last.start, last.minutes) : "20:00", minutes: 15, energy: [3, 4], icon: "music", mood: "" }]);
        }}
      >
        <Icon name="plus" size={16} /> Add a moment
      </button>
    </Sheet>
  );
}
