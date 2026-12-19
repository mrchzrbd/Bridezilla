"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, type IconName } from "./Icon";
import { useStore } from "@/lib/store";
import { can, uid } from "@/lib/model";

export function Panel({ title, icon, children, more }: { title: string; icon: IconName; children: React.ReactNode; more?: { href: string; label: string } }) {
  return (
    <section className="card p-4">
      <header className="mb-3 flex items-center gap-2">
        <Icon name={icon} size={16} className="text-ink-3" />
        <h3 className="flex-1 text-[15.5px] font-semibold">{title}</h3>
        {more && (
          <Link href={more.href} className="link-more text-[14px]">
            <span>{more.label}</span>
            <Icon name="arrowRight" size={14} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

export function ago(t: number) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function DoNotPlay() {
    const { space, me, update } = useStore();
    const edit = can(me, "edit");
    const [text, setText] = useState("");
    return (
      <Panel title="Do not play" icon="ban">
        {space.banned.length === 0 && <p className="mb-3 text-[14.5px] text-ink-3">Songs or artists the DJ must never play. The app warns anyone who tries to add them.</p>}
        <ul className="mb-3 flex flex-wrap gap-1.5">
          {space.banned.map((b) => (
            <li key={b.id} className="badge badge-brick !h-8 !pr-1 !text-[13px]" title={b.reason}>
              {b.text}
              {edit && (
                <button className="grid h-6 w-6 place-items-center rounded-full hover:bg-brick/10" aria-label={`Remove ${b.text}`} onClick={() => update((s) => ({ ...s, banned: s.banned.filter((x) => x.id !== b.id) }))}>
                  <Icon name="close" size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
        {edit && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = text.trim();
              if (!t || !me) return;
              update((s) => ({ ...s, banned: [...s.banned, { id: uid(), text: t, by: me.id }] }), `banned “${t}”`);
              setText("");
            }}
          >
            <input className="field !h-10 flex-1 text-[14.5px]" value={text} onChange={(e) => setText(e.target.value)} placeholder="Song or artist" />
            <button className="btn btn-sm btn-secondary !h-10" disabled={!text.trim()}>
              Add
            </button>
          </form>
        )}
      </Panel>
    );
  }
