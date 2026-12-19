"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Bar, Empty, Face, cx } from "@/components/ui";
import { DoNotPlay, Panel, ago } from "@/components/bits";
import { LangMix } from "@/components/LangMix";
import { RunOfShowEditor } from "@/components/RunOfShowEditor";
import { useSearch } from "@/components/Shell";
import { Artwork } from "@/components/music";
import { useStore } from "@/lib/store";
import { LANGS, can, clockAdd, fmtMin, itemMs, segmentStats, type Lang } from "@/lib/model";

export default function Overview() {
  const { space, me } = useStore();
  const search = useSearch();
  const [editing, setEditing] = useState(false);
  const edit = can(me, "edit");

  const days = Math.ceil((new Date(`${space.date}T16:00:00`).getTime() - Date.now()) / 86_400_000);
  const inSet = space.items.filter((i) => i.status === "in");
  const plannedMin = inSet.reduce((a, i) => a + itemMs(i), 0) / 60_000;
  const totalMin = space.segments.reduce((a, s) => a + s.minutes, 0);
  const proposed = space.items.filter((i) => i.status === "proposed");
  const needsMe = space.items.filter((i) => me && i.status !== "in" && i.votes[me.id] == null);
  const langs = useMemo(() => {
    const m = Object.fromEntries(LANGS.map((l) => [l.id, 0])) as Record<Lang, number>;
    inSet.forEach((i) => (m[i.lang] += itemMs(i)));
    return m;
  }, [inSet]);

  return (
    <div className="grid gap-8">
      <section className="relative overflow-hidden rounded-[var(--radius-xl)] bg-grain-sage px-6 py-8 text-ivory md:px-10 md:py-10">
        <p className="eyebrow !text-ivory/70">{new Date(`${space.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {space.venue}</p>
        <h1 className="display mt-2 text-[40px] leading-[1.02] md:text-[56px]">
          {days > 0 ? (
            <>
              {days} days to get <em className="text-clay-200">the music</em> right
            </>
          ) : (
            <>Tonight&apos;s the night</>
          )}
        </h1>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat icon="music" label="Songs in the plan" value={String(inSet.length)} />
          <Stat icon="clock" label={`of ${fmtMin(totalMin)} covered`} value={fmtMin(plannedMin)} />
          <Stat icon="thumbUp" label="Waiting on votes" value={String(proposed.length + space.items.filter((i) => i.status === "maybe").length)} href="/votes" />
          <Stat icon="star" label="Must-plays" value={String(space.items.filter((i) => i.must).length)} />
        </div>
        {inSet.length > 0 && (
          <div className="mt-6 max-w-xl">
            <LangMix ms={langs} dark />
          </div>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <section className="min-w-0">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Run of show</p>
              <h2 className="display text-[28px] leading-tight">Every moment, in order</h2>
            </div>
            {edit && (
              <button className="btn btn-sm btn-secondary" onClick={() => setEditing(true)}>
                <Icon name="edit" size={15} /> Edit moments
              </button>
            )}
          </div>
          <ol className="relative grid gap-2.5">
            <span className="absolute top-4 bottom-4 left-[27px] w-px bg-line" aria-hidden />
            {space.segments.map((s, i) => {
              const st = segmentStats(space, s.id);
              const end = clockAdd(s.start, s.minutes);
              return (
                <li key={s.id} className="relative" style={{ animation: `fade-up 380ms ${i * 35}ms var(--ease-out) both` }}>
                  <Link href={`/s/${s.id}`} className="card card-hover group flex items-center gap-4 px-3.5 py-3.5 md:px-4">
                    <span className={cx("relative z-10 grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full ring-4 ring-ivory", st.fill >= 0.95 ? "bg-sage-600 text-white" : st.inSet.length ? "bg-sage-100 text-sage-700" : "bg-linen text-ink-3")}>
                      <Icon name={(st.fill >= 0.95 ? "check" : s.icon) as IconName} size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5">
                        <span className="num text-[13px] font-semibold text-ink-3">
                          {s.start}–{end}
                        </span>
                        <h3 className="text-[17px] font-semibold">{s.name}</h3>
                        {st.proposed > 0 && <span className="badge badge-ochre !h-5 !px-2 !text-[11px]">{st.proposed} proposed</span>}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[14px] text-ink-3">{s.mood}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <Bar value={st.fill} className="max-w-[260px] flex-1" tone={st.over > 5 * 60_000 ? "clay" : "sage"} />
                        <span className="num shrink-0 text-[13px] text-ink-2">
                          {st.inSet.length} {st.inSet.length === 1 ? "song" : "songs"} · {fmtMin(st.ms / 60_000)} / {fmtMin(s.minutes)}
                        </span>
                      </div>
                    </div>
                    <div className="hidden shrink-0 -space-x-3 sm:flex">
                      {st.inSet.slice(0, 4).map((it) => (
                        <span key={it.id} className="rounded-[10px] ring-2 ring-white">
                          <Artwork track={it.track} size={40} />
                        </span>
                      ))}
                    </div>
                    <Icon name="chevronRight" className="shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              );
            })}
          </ol>
          {space.items.length === 0 && (
            <div className="mt-6">
              <Empty
                icon="search"
                title="Start with the songs you already know"
                body="The zaffe for the entrance, the first dance, the dabke. Search Apple Music or paste a link, then pick the moment."
                action={
                  <button className="btn btn-accent" onClick={() => search.open()}>
                    <Icon name="search" size={16} /> Find songs
                  </button>
                }
              />
            </div>
          )}
        </section>

        <aside className="grid min-w-0 content-start gap-6">
          <Panel title="Needs your vote" icon="thumbUp" more={needsMe.length ? { href: "/votes", label: "Vote" } : undefined}>
            {needsMe.length === 0 ? (
              <p className="text-[14.5px] text-ink-3">You&apos;re all caught up.</p>
            ) : (
              <ul className="grid gap-2">
                {needsMe.slice(0, 4).map((i) => (
                  <li key={i.id} className="flex items-center gap-2.5">
                    <Artwork track={i.track} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold">{i.track.title}</span>
                      <span className="block truncate text-[13px] text-ink-3">{space.segments.find((s) => s.id === i.segment)?.name}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <DoNotPlay />
          <Panel title="Latest" icon="activity">
            {space.activity.length === 0 ? (
              <p className="text-[14.5px] text-ink-3">What everyone adds and approves shows up here.</p>
            ) : (
              <ul className="grid gap-2.5">
                {space.activity.slice(0, 8).map((a) => {
                  const p = space.people.find((x) => x.id === a.by);
                  return (
                    <li key={a.id} className="flex gap-2.5 text-[14px]">
                      <Face p={p} size={22} />
                      <span className="min-w-0 flex-1 text-ink-2">
                        <b className="font-semibold text-ink">{p?.name ?? "Someone"}</b> {a.text}
                        <span className="block text-[12.5px] text-ink-3">{ago(a.at)}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
      <RunOfShowEditor open={editing} onClose={() => setEditing(false)} />
    </div>
  );
}

function Stat({ icon, label, value, href }: { icon: IconName; label: string; value: string; href?: string }) {
  const body = (
    <>
      <Icon name={icon} size={17} className="text-ivory/60" />
      <span className="num display mt-1 block text-[28px] leading-none">{value}</span>
      <span className="mt-1 block text-[13px] text-ivory/70">{label}</span>
    </>
  );
  const cls = "rounded-[var(--radius-md)] bg-white/10 px-4 py-3 backdrop-blur-sm";
  return href ? (
    <Link href={href} className={cx(cls, "transition-colors hover:bg-white/15")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

