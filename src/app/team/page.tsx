"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Face, Menu, MenuItem, Modal, cx } from "@/components/ui";
import { useStore } from "@/lib/store";
import { usePlayer } from "@/lib/player";
import { appleConfigured } from "@/lib/musickit";
import { freshSpace } from "@/lib/defaults";
import { can, type Role } from "@/lib/model";

const ROLES: Record<Role, { label: string; hint: string }> = {
  owner: { label: "Owner", hint: "Everything, including who can edit" },
  editor: { label: "Editor", hint: "Adds songs straight into the plan, orders, approves" },
  guest: { label: "Guest", hint: "Proposes songs and votes; an editor says yes" },
};

export default function Team() {
  const { space, me, update, setMe, toast, sync } = useStore();
  const player = usePlayer();
  const admin = can(me, "admin");
  const [apple, setApple] = useState<boolean | null>(null);
  const [reset, setReset] = useState(false);
  useEffect(() => {
    appleConfigured().then(setApple);
  }, []);

  const added = (id: string) => space.items.filter((i) => i.addedBy === id).length;
  const link = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <div>
        <p className="eyebrow">Team</p>
        <h1 className="display text-[36px] leading-tight md:text-[44px]">Who&apos;s planning</h1>
        <p className="mt-1 text-[16px] text-ink-2">Share the link. People open it, add themselves, and start adding and voting.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] bg-white p-2 pl-4 shadow-[var(--shadow-1)]">
          <Icon name="link" size={16} className="text-ink-3" />
          <code className="min-w-0 flex-1 truncate text-[14.5px]">{link}</code>
          <button className="btn btn-primary btn-sm" onClick={() => navigator.clipboard.writeText(link).then(() => toast("Link copied", { tone: "success" }))}>
            Copy link
          </button>
        </div>
        <p className="mt-2 text-[13.5px] text-ink-3">
          {sync === "local"
            ? "Shared storage isn't connected yet, so changes stay on this device. See the README to connect Supabase."
            : "If a share code is set on the site, people type it once on their device."}
        </p>
      </div>

      <section>
        <ul className="grid gap-2">
          {space.people.map((p) => (
            <li key={p.id} className="card flex items-center gap-3 px-4 py-3">
              <Face p={p} size={40} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {p.name} {p.id === me?.id && <span className="text-[13px] font-normal text-ink-3">(you)</span>}
                </p>
                <p className="text-[13.5px] text-ink-3">
                  {p.tag ? `${p.tag} · ` : ""}
                  {added(p.id)} songs added
                </p>
              </div>
              {admin && p.id !== me?.id ? (
                <Menu
                  trigger={(open) => (
                    <button className="btn btn-sm btn-secondary" onClick={open}>
                      {ROLES[p.role].label} <Icon name="chevronDown" size={14} />
                    </button>
                  )}
                >
                  {(close) => (
                    <>
                      {(Object.keys(ROLES) as Role[]).map((r) => (
                        <MenuItem key={r} on={p.role === r} onClick={() => (update((s) => ({ ...s, people: s.people.map((x) => (x.id === p.id ? { ...x, role: r } : x)) }), `made ${p.name} ${ROLES[r].label.toLowerCase()}`), close())}>
                          <span className="block">{ROLES[r].label}</span>
                          <span className="block text-[12.5px] text-ink-3">{ROLES[r].hint}</span>
                        </MenuItem>
                      ))}
                      <MenuItem icon="trash" danger onClick={() => (update((s) => ({ ...s, people: s.people.filter((x) => x.id !== p.id) })), close())}>
                        Remove from team
                      </MenuItem>
                    </>
                  )}
                </Menu>
              ) : (
                <span className={cx("badge", p.role === "owner" ? "badge-ink" : p.role === "editor" ? "badge-sage" : "badge-plain")}>{ROLES[p.role].label}</span>
              )}
            </li>
          ))}
        </ul>
        <button className="btn btn-ghost btn-sm mt-3" onClick={() => setMe(null)}>
          <Icon name="user" size={15} /> Not {me?.name}? Switch person
        </button>
      </section>

      <section className="card grid gap-4 p-5">
        <h2 className="display text-[22px]">Settings</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">Name of this space</span>
            <input className="field" disabled={!admin} defaultValue={space.title} onBlur={(e) => e.target.value.trim() && update((s) => ({ ...s, title: e.target.value.trim() }))} />
          </label>
          <label>
            <span className="label">Wedding day</span>
            <input type="date" className="field" disabled={!admin} defaultValue={space.date} onBlur={(e) => e.target.value && update((s) => ({ ...s, date: e.target.value }))} />
          </label>
          <label className="sm:col-span-2">
            <span className="label">Where</span>
            <input className="field" disabled={!admin} defaultValue={space.venue} onBlur={(e) => update((s) => ({ ...s, venue: e.target.value.trim() }))} />
          </label>
          <label>
            <span className="label">Apple Music country</span>
            <select className="field" disabled={!admin} value={space.settings.country} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, country: e.target.value } }))}>
              <option value="fr">France</option>
              <option value="lb">Lebanon</option>
              <option value="am">Armenia</option>
              <option value="gb">United Kingdom</option>
              <option value="us">United States</option>
            </select>
            <span className="hint">Search results and links follow this storefront.</span>
          </label>
          <label>
            <span className="label">New people join as</span>
            <select className="field" disabled={!admin} value={space.settings.newRole} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, newRole: e.target.value as Role } }))}>
              <option value="editor">Editors</option>
              <option value="guest">Guests (propose and vote)</option>
            </select>
            <span className="hint">Switch to guests before sharing the link widely.</span>
          </label>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="display flex items-center gap-2 text-[22px]">
          <Icon name="music" /> Apple Music
        </h2>
        {apple === null ? (
          <p className="mt-2 text-ink-3">Checking…</p>
        ) : apple ? (
          <div className="mt-2">
            <p className="text-[15px] text-ink-2">Connected on the site. Sign in on this device to hear full songs and save sets as playlists in your library.</p>
            <button className="btn btn-primary mt-3" onClick={() => player.connectApple().then((ok) => toast(ok ? "Apple Music connected" : "Apple Music didn't connect", { tone: ok ? "success" : "error" }))} disabled={player.full}>
              {player.full ? "Connected on this device" : "Sign in to Apple Music"}
            </button>
          </div>
        ) : (
          <p className="mt-2 text-[15px] text-ink-2">
            Search, 30-second previews and “open in Apple Music” links work for everyone already. Full-song playback and saving playlists need an Apple Developer key on the site (APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY). Steps are in the README.
          </p>
        )}
      </section>

      {admin && (
        <section className="rounded-[var(--radius-lg)] p-5 hairline">
          <h2 className="font-semibold text-brick">Start over</h2>
          <p className="mt-1 text-[14.5px] text-ink-3">Clears every song, vote and person. Download a backup from the DJ sheet first.</p>
          <button className="btn btn-sm mt-3 text-brick hairline hover:bg-brick-50" onClick={() => setReset(true)}>
            Clear everything
          </button>
          <Modal open={reset} onClose={() => setReset(false)} title="Clear everything?" size="sm" footer={
            <>
              <button className="btn btn-secondary" onClick={() => setReset(false)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => { const keep = me!; update(() => ({ ...freshSpace(), people: [{ ...keep, role: "owner" }] })); setReset(false); toast("Cleared. Fresh start."); }}>Clear</button>
            </>
          }>
            <p className="text-[15px] text-ink-2">All {space.items.length} songs, votes, notes and {space.people.length - 1} other people go. You stay as the owner.</p>
          </Modal>
        </section>
      )}
    </div>
  );
}
