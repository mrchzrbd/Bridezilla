"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon, type IconName } from "@/components/Icon";
import { Bar, Empty, cx } from "@/components/ui";
import { ItemRow } from "@/components/music";
import { LangMix } from "@/components/LangMix";
import { SuggestionList } from "@/components/Suggest";
import { useSearch } from "@/components/Shell";
import { useStore } from "@/lib/store";
import { usePlayer } from "@/lib/player";
import { ENERGY, LANGS, STATUS, can, clockAdd, fmtMin, itemMs, segmentStats, type Item, type Lang, type Status } from "@/lib/model";

export default function SegmentPage() {
  const { id } = useParams<{ id: string }>();
  const { space, me, update } = useStore();
  const search = useSearch();
  const player = usePlayer();
  const [lang, setLang] = useState<Lang | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const idx = space.segments.findIndex((s) => s.id === id);
  const seg = space.segments[idx];
  const st = useMemo(() => segmentStats(space, id), [space, id]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  if (!seg)
    return (
      <Empty
        icon="alert"
        title="This moment doesn't exist any more"
        body="Someone may have removed or renamed it."
        action={
          <Link className="btn btn-primary" href="/">
            Back to the plan
          </Link>
        }
      />
    );

  const edit = can(me, "edit");
  const filtered = st.items.filter((i) => (!lang || i.lang === lang) && (!status || i.status === status));
  const sortable = edit && !lang && !status;
  const queue = filtered.map((i) => i.track);
  const prev = space.segments[idx - 1], next = space.segments[idx + 1];

  // a running clock: when each song would start if played in this order
  let clock = 0;
  const startAt: Record<string, string> = {};
  st.items.forEach((i) => {
    if (i.status !== "in") return;
    startAt[i.id] = clockAdd(seg.start, clock / 60_000);
    clock += itemMs(i);
  });

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = st.items.map((i) => i.id);
    const order = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    update((s) => {
      const mine = s.items.filter((i) => i.segment === id);
      const rest = s.items.filter((i) => i.segment !== id);
      const pos = (x: Item) => (order.indexOf(x.id) + 1 || 9999);
      return { ...s, items: [...rest, ...mine.sort((a, b) => pos(a) - pos(b))] };
    });
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-[14px] text-ink-3">
        <Link href="/" className="inline-flex items-center gap-1 hover:text-ink">
          <Icon name="chevronLeft" size={16} /> Plan
        </Link>
        <span className="flex-1" />
        {prev && (
          <Link href={`/s/${prev.id}`} className="inline-flex items-center gap-1 rounded-full px-2 py-1 hover:bg-ink/5 hover:text-ink">
            <Icon name="chevronLeft" size={15} /> {prev.name}
          </Link>
        )}
        {next && (
          <Link href={`/s/${next.id}`} className="inline-flex items-center gap-1 rounded-full px-2 py-1 hover:bg-ink/5 hover:text-ink">
            {next.name} <Icon name="chevronRight" size={15} />
          </Link>
        )}
      </div>

      <header className="card overflow-hidden">
        <div className="bg-contour px-5 py-6 md:px-8">
          <div className="flex flex-wrap items-start gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-sage-700 text-ivory">
              <Icon name={seg.icon as IconName} size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="num eyebrow">
                {seg.start}–{clockAdd(seg.start, seg.minutes)} · {fmtMin(seg.minutes)} · energy {ENERGY[seg.energy[0]].toLowerCase()}
                {seg.energy[1] !== seg.energy[0] ? ` to ${ENERGY[seg.energy[1]].toLowerCase()}` : ""}
              </p>
              <h1 className="display mt-1 text-[36px] leading-tight md:text-[44px]">{seg.name}</h1>
              {seg.mood && <p className="mt-1 max-w-2xl text-[16px] text-ink-2">{seg.mood}</p>}
            </div>
            <div className="flex gap-2">
              <button className="btn btn-secondary" disabled={!st.inSet.length} onClick={() => player.play(st.inSet.map((i) => i.track), 0, seg.name)}>
                <Icon name="play" size={15} className="fill-current" /> Play set
              </button>
              <button className="btn btn-accent" onClick={() => search.open(seg.id)}>
                <Icon name="plus" size={16} /> Add songs
              </button>
            </div>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <div className="mb-1.5 flex justify-between text-[13.5px]">
                <span className="text-ink-2">
                  {st.inSet.length} in the set · {fmtMin(st.ms / 60_000)} of {fmtMin(seg.minutes)}
                </span>
                <span className={cx("num font-semibold", st.over > 5 * 60_000 ? "text-clay-600" : "text-sage-700")}>
                  {st.over > 60_000 ? `${fmtMin(st.over / 60_000)} too long` : st.over < -60_000 ? `${fmtMin(-st.over / 60_000)} to fill` : "Just right"}
                </span>
              </div>
              <Bar value={st.fill} tone={st.over > 5 * 60_000 ? "clay" : "sage"} />
            </div>
            <LangMix ms={st.langs} />
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
        <section className="min-w-0">
          <div className="scroll-x mb-3 flex items-center gap-1.5">
            <button className="chip !h-8 !text-[13px]" data-on={!status} onClick={() => setStatus(null)}>
              All {st.items.length}
            </button>
            {(["in", "maybe", "proposed"] as Status[]).map((s) => (
              <button key={s} className="chip !h-8 !text-[13px]" data-on={status === s} onClick={() => setStatus(status === s ? null : s)}>
                {STATUS[s].label} {st.items.filter((i) => i.status === s).length}
              </button>
            ))}
            <span className="mx-1 h-5 w-px bg-line" />
            {LANGS.filter((l) => st.items.some((i) => i.lang === l.id)).map((l) => (
              <button key={l.id} className="chip !h-8 !text-[13px]" data-on={lang === l.id} onClick={() => setLang(lang === l.id ? null : l.id)}>
                <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />
                {l.short}
              </button>
            ))}
          </div>
          {st.items.length === 0 ? (
            <Empty
              title={`Nothing for ${seg.name.toLowerCase()} yet`}
              body="Search Apple Music, paste a link, or take ideas from the suggestions."
              action={
                <button className="btn btn-accent" onClick={() => search.open(seg.id)}>
                  <Icon name="search" size={16} /> Find songs
                </button>
              }
            />
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={filtered.map((i) => i.id)} strategy={verticalListSortingStrategy}>
                <ol className="grid gap-2">
                  {filtered.map((i, n) => (
                    <SortableRow key={i.id} item={i} n={n + 1} queue={queue} label={seg.name} sortable={sortable} at={startAt[i.id]} />
                  ))}
                </ol>
              </SortableContext>
            </DndContext>
          )}
          {sortable && st.items.length > 1 && <p className="mt-3 text-[13px] text-ink-3">Drag to set the order the DJ plays them. Times on the left are when each song would start.</p>}
        </section>
        <aside className="min-w-0">
          <h2 className="display mb-1 text-[22px]">More like this moment</h2>
          <p className="mb-3 text-[14px] text-ink-3">Songs that go with what you picked here, Spotify-radio style.</p>
          <SuggestionList items={st.items} segment={seg.id} empty="Add two or three songs to this moment and suggestions show up here." max={20} />
        </aside>
      </div>
    </div>
  );
}

function SortableRow({ item, n, queue, label, sortable, at }: { item: Item; n: number; queue: import("@/lib/model").Track[]; label: string; sortable: boolean; at?: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled: !sortable });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 20 : undefined }} className={cx("relative flex items-start gap-2", isDragging && "opacity-90 [&>div]:shadow-[var(--shadow-3)]")}>
      <span className="num mt-4 hidden w-11 shrink-0 text-right text-[12.5px] text-ink-3 sm:block">{at ?? ""}</span>
      <div className="min-w-0 flex-1">
        <ItemRow
          item={item}
          n={n}
          queue={queue}
          label={label}
          handle={
            sortable ? (
              <button className="grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center text-ink-3 hover:text-ink active:cursor-grabbing" aria-label={`Reorder ${item.track.title}`} {...attributes} {...listeners}>
                <Icon name="grip" size={16} />
              </button>
            ) : undefined
          }
        />
      </div>
    </li>
  );
}
