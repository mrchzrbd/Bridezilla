"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Empty, cx } from "@/components/ui";
import { ItemRow } from "@/components/music";
import { useActions, useStore } from "@/lib/store";
import { can, score, type Item } from "@/lib/model";

type View = "todo" | "proposed" | "maybe" | "split";

export default function Votes() {
  const { space, me } = useStore();
  const { patchItem } = useActions();
  const [view, setView] = useState<View>("todo");
  const edit = can(me, "edit");
  const people = space.people.length;

  const open = space.items.filter((i) => i.status !== "in");
  const lists: Record<View, Item[]> = {
    todo: open.filter((i) => me && i.votes[me.id] == null),
    proposed: space.items.filter((i) => i.status === "proposed"),
    maybe: space.items.filter((i) => i.status === "maybe"),
    split: space.items.filter((i) => Object.values(i.votes).includes(1) && Object.values(i.votes).includes(-1)),
  };
  const list = [...lists[view]].sort((a, b) => score(b) - score(a));
  const labels: Record<View, string> = { todo: "Waiting for me", proposed: "Proposed", maybe: "Maybe", split: "Split votes" };

  return (
    <div className="mx-auto max-w-3xl">
      <p className="eyebrow">Votes</p>
      <h1 className="display text-[36px] leading-tight md:text-[44px]">Decide together</h1>
      <p className="mt-1 text-[16px] text-ink-2">
        Anyone can propose; {edit ? "you" : "editors"} turn a yes into the plan. A song with a clear majority of the team gets a one-tap approve.
      </p>
      <div className="scroll-x mt-5 mb-4 flex gap-1.5">
        {(Object.keys(lists) as View[]).map((v) => (
          <button key={v} className="chip" data-on={view === v} onClick={() => setView(v)}>
            {labels[v]} <span className="num opacity-60">{lists[v].length}</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty icon="check" title="Nothing here" body={view === "todo" ? "You've voted on everything open. Nice." : "No songs in this list right now."} />
      ) : (
        <ul className="grid gap-2">
          {list.map((i) => {
            const yes = Object.values(i.votes).filter((v) => v === 1).length;
            const majority = yes > people / 2;
            return (
              <li key={i.id}>
                <ItemRow item={i} queue={list.map((x) => x.track)} label="Votes" showSegment />
                {edit && i.status !== "in" && (
                  <div className="mt-1.5 flex items-center gap-2 pl-2 text-[13px] text-ink-3">
                    <span className="num">
                      {yes} of {people} said yes
                    </span>
                    <button className={cx("btn btn-sm !h-8", majority ? "btn-primary" : "btn-secondary")} onClick={() => patchItem(i.id, { status: "in" }, `approved “${i.track.title}”`)}>
                      <Icon name="check" size={14} /> Put it in the set
                    </button>
                    {i.status === "proposed" && (
                      <button className="btn btn-ghost btn-sm !h-8" onClick={() => patchItem(i.id, { status: "maybe" })}>
                        Keep as maybe
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
