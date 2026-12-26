"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { registerTrips } from "./tripRegistry";
import { BY_ID } from "@/data/destinations";
import {
  GUEST_ID,
  INITIAL_LOCAL,
  emptyPlanning,
  giftSetup,
  guestSetup,
  guestShared,
  initialShared,
  type ActivityEntry,
  type Lang,
  type LocalState,
  type Localized,
  type SharedState,
  type Traveller,
} from "./model";
import { mergeBoards, mergeMemos } from "./boards";

const SHARED_KEY = "hq-shared-v2";
const LOCAL_KEY = "hq-local-v2";
const SNAPSHOT_KEY = "hq-snapshots-v2";
/** Set while this device is in guest mode. A guest has separate keys, so nothing mixes with the couple's copy. */
const GUEST_FLAG = "hq-guest";
const COUPLE_KEYS = { shared: SHARED_KEY, local: LOCAL_KEY, snapshots: SNAPSHOT_KEY };
const GUEST_KEYS = { shared: "hq-guest-shared-v1", local: "hq-guest-local-v1", snapshots: "hq-guest-snapshots-v1" };

export type SyncStatus = "local" | "loading" | "synced" | "saving" | "offline" | "error";

export interface Toast {
  id: number;
  text: string;
  tone?: "default" | "success" | "error";
  action?: { label: string; run: () => void };
}

type Updater = (s: SharedState) => SharedState;

interface Store {
  ready: boolean;
  s: SharedState;
  local: LocalState;
  me: Traveller | null;
  partner: Traveller | null;
  lang: Lang;
  sync: SyncStatus;
  update: (fn: Updater, log?: Localized) => void;
  setLocal: (patch: Partial<LocalState>) => void;
  setLang: (l: Lang) => void;
  toast: (t: Omit<Toast, "id">) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  snapshot: (label: string) => void;
  snapshots: () => { at: string; label: string; data: SharedState }[];
  restoreGift: () => void;
  /** Marc only: put everything back in the wrapping paper, as if never opened. */
  rewrap: () => void;
  clearPlanning: () => void;
  restoreSnapshot: (at: string) => void;
  /** Guest mode: a private space on this device that never reads or writes the couple's. */
  guest: boolean;
  enterGuest: () => Promise<void>;
  leaveGuest: () => void;
}

const Ctx = createContext<Store | null>(null);

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

/** Fill in fields added in later versions so older saves never crash. */
function normalise(s: Partial<SharedState>, base: SharedState = initialShared()): SharedState {
  return {
    ...base,
    ...s,
    trip: { ...base.trip, ...(s.trip ?? {}) },
    choice: { ...base.choice, ...(s.choice ?? {}) },
    boards: s.boards ?? [],
    memos: s.memos ?? [],
    inspo: s.inspo ?? [],
    games: s.games ?? {},
    passes: s.passes ?? {},
    travellers: (s.travellers ?? base.travellers).map((t, i) => ({ ...base.travellers[i % base.travellers.length], ...t })),
  } as SharedState;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [s, setS] = useState<SharedState>(initialShared);
  const [local, setLocalState] = useState<LocalState>(INITIAL_LOCAL);
  const [sync, setSync] = useState<SyncStatus>("loading");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [guest, setGuest] = useState(false);

  const rev = useRef<number | null>(null);
  const remoteEnabled = useRef(false);
  const preview = useRef(false);
  const keys = useRef(COUPLE_KEYS);
  const inflight = useRef<Promise<void> | null>(null);
  const dirty = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(s);
  latest.current = s;
  // trips the couple built become lookups like any catalogue place, before children render
  registerTrips(s.trips);

  /* ---------- load ---------- */
  useEffect(() => {
    // ?preview=1: a throwaway copy for checking pages; never reads or writes the couple's shared space
    if (new URLSearchParams(location.search).has("preview") || sessionStorage.getItem("hq-preview")) {
      sessionStorage.setItem("hq-preview", "1");
      preview.current = true;
      const now = new Date().toISOString();
      setS({ ...initialShared(), giftOpenedAt: now, reviewedAt: now });
      setLocalState({ ...INITIAL_LOCAL, me: initialShared().travellers[1]?.id ?? null });
      setReady(true);
      setSync("local");
      return;
    }
    // guest mode (picked in the app, or opened with ?guest=1): returns before anything talks to /api/space
    const url = new URL(location.href);
    if (url.searchParams.has("guest")) {
      localStorage.setItem(GUEST_FLAG, "1");
      url.searchParams.delete("guest");
      history.replaceState(history.state, "", url);
    }
    if (localStorage.getItem(GUEST_FLAG)) {
      keys.current = GUEST_KEYS;
      const l = read(GUEST_KEYS.local, { ...INITIAL_LOCAL, ui: { lang: read(LOCAL_KEY, INITIAL_LOCAL).ui.lang ?? "fr" } });
      const base = guestShared(l.ui.lang as Lang);
      setS(normalise(read<Partial<SharedState>>(GUEST_KEYS.shared, base), base));
      setLocalState({ ...l, me: GUEST_ID });
      setGuest(true);
      setReady(true);
      setSync("local");
      return;
    }
    const cached = normalise(read<Partial<SharedState>>(SHARED_KEY, initialShared()));
    setS(cached);
    setLocalState(read(LOCAL_KEY, INITIAL_LOCAL));
    setReady(true);

    fetch("/api/space", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 501) {
          setSync("local");
          return;
        }
        if (!r.ok) throw new Error(String(r.status));
        const body = (await r.json()) as { data: SharedState | null; rev: number };
        remoteEnabled.current = true;
        rev.current = body.rev;
        if (body.data) {
          const remote = normalise(body.data);
          setS(remote);
          localStorage.setItem(SHARED_KEY, JSON.stringify(remote));
        } else {
          // first ever open: push the gift setup (or whatever this device has)
          dirty.current = true;
          scheduleSave(0);
        }
        setSync("synced");
      })
      .catch(() => setSync(navigator.onLine ? "error" : "offline"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- save ---------- */
  const save = useCallback(async () => {
    if (!remoteEnabled.current || !dirty.current) return;
    dirty.current = false;
    setSync("saving");
    try {
      const r = await fetch("/api/space", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data: latest.current, baseRev: rev.current }),
      });
      if (r.status === 409) {
        // the partner saved in between: keep their version, re-apply ours on top
        const body = (await r.json()) as { data: SharedState; rev: number };
        rev.current = body.rev;
        const merged = mergeShared(normalise(body.data), latest.current);
        setS(merged);
        dirty.current = true;
        scheduleSave(200);
        return;
      }
      if (!r.ok) throw new Error(String(r.status));
      const body = (await r.json()) as { rev: number };
      rev.current = body.rev;
      setSync(dirty.current ? "saving" : "synced");
    } catch {
      dirty.current = true;
      setSync(navigator.onLine ? "error" : "offline");
      scheduleSave(8000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const push = useCallback(async () => {
    if (inflight.current) await inflight.current;
    const run = save();
    inflight.current = run;
    await run;
    if (inflight.current === run) inflight.current = null;
  }, [save]);

  const scheduleSave = useCallback(
    (ms = 900) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(push, ms);
    },
    [push],
  );

  /* ---------- poll for the partner's changes ---------- */
  useEffect(() => {
    const pull = async () => {
      if (!remoteEnabled.current || dirty.current || document.hidden) return;
      try {
        const r = await fetch("/api/space", { cache: "no-store" });
        if (!r.ok) return;
        const body = (await r.json()) as { data: SharedState | null; rev: number };
        if (body.data && body.rev !== rev.current && !dirty.current) {
          rev.current = body.rev;
          const remote = normalise(body.data);
          setS(remote);
          localStorage.setItem(SHARED_KEY, JSON.stringify(remote));
        }
      } catch {
        /* offline: try again later */
      }
    };
    const id = setInterval(pull, 20000);
    const onVis = () => !document.hidden && pull();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", () => scheduleSave(0));
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [scheduleSave]);

  /* ---------- api ---------- */
  const setLocal = useCallback((patch: Partial<LocalState>) => {
    setLocalState((prev) => {
      const next = { ...prev, ...patch };
      if (!preview.current) localStorage.setItem(keys.current.local, JSON.stringify(next));
      return next;
    });
  }, []);

  const meId = local.me;
  const update = useCallback(
    (fn: Updater, log?: Localized) => {
      setS((prev) => {
        let next = fn(prev);
        if (log) {
          const entry: ActivityEntry = { at: new Date().toISOString(), who: meId ?? "", text: log };
          next = { ...next, activity: [entry, ...next.activity].slice(0, 60) };
        }
        if (!preview.current) localStorage.setItem(keys.current.shared, JSON.stringify(next));
        return next;
      });
      dirty.current = true;
      scheduleSave();
    },
    [meId, scheduleSave],
  );

  const toastId = useRef(0);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = ++toastId.current;
      setToasts((list) => [...list.slice(-2), { ...t, id }]);
      setTimeout(() => dismissToast(id), t.action ? 6000 : 3500);
    },
    [dismissToast],
  );

  const snapshots = useCallback((): { at: string; label: string; data: SharedState }[] => {
    try {
      return JSON.parse(localStorage.getItem(keys.current.snapshots) ?? "[]");
    } catch {
      return [];
    }
  }, []);
  const snapshot = useCallback(
    (label: string) => {
      const list = [{ at: new Date().toISOString(), label, data: latest.current }, ...snapshots()].slice(0, 8);
      localStorage.setItem(keys.current.snapshots, JSON.stringify(list));
    },
    [snapshots],
  );
  const restoreSnapshot = useCallback(
    (at: string) => {
      const snap = snapshots().find((x) => x.at === at);
      if (snap) update(() => normalise(snap.data));
    },
    [snapshots, update],
  );
  const restoreGift = useCallback(() => {
    snapshot("Before restoring Marc's setup");
    if (guest) update((p) => ({ ...p, ...guestSetup(p.travellers[0]?.language) }));
    else update((p) => ({ ...p, ...giftSetup(), reviewedAt: null }));
  }, [snapshot, update, guest]);
  const rewrap = useCallback(() => {
    update(() => initialShared());
    setLocal({ me: null, lastSeen: null, ui: {} });
    localStorage.removeItem(keys.current.snapshots);
  }, [update, setLocal]);
  const clearPlanning = useCallback(() => {
    snapshot("Before clearing our planning");
    update((p) => ({ ...p, ...emptyPlanning() }));
  }, [snapshot, update]);

  /** Both ways reload the page, so a guest's state and the couple's never live in memory together. */
  const enterGuest = useCallback(async () => {
    // send the couple's last edits first; the pause lets a merge after a conflict reach `latest`
    for (let i = 0; i < 4 && remoteEnabled.current && (dirty.current || inflight.current); i++) {
      if (i) await new Promise((r) => setTimeout(r, 300));
      await push();
    }
    if (remoteEnabled.current && dirty.current) {
      const fr = document.documentElement.lang === "fr";
      toast({ text: fr ? "Vos derniers changements ne sont pas encore enregistrés. Réessayez dans un instant." : "Your last changes aren't saved yet. Try again in a moment.", tone: "error" });
      return;
    }
    localStorage.setItem(GUEST_FLAG, "1");
    location.assign("/");
  }, [push, toast]);
  const leaveGuest = useCallback(() => {
    localStorage.removeItem(GUEST_FLAG);
    location.assign("/");
  }, []);

  const me = s.travellers.find((t) => t.id === meId) ?? null;
  const partner = me ? s.travellers.find((t) => t.id !== me.id) ?? null : null;
  const lang: Lang = me?.language ?? (local.ui.lang as Lang | undefined) ?? "fr";

  const setLang = useCallback(
    (l: Lang) => {
      if (meId) update((p) => ({ ...p, travellers: p.travellers.map((t) => (t.id === meId ? { ...t, language: l } : t)) }));
      setLocal({ ui: { ...local.ui, lang: l } });
    },
    [meId, update, setLocal, local.ui],
  );

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // ids of places that no longer exist (a deleted trip) never reach the pages
  const view = useMemo(() => cleanIds(s), [s]);
  const value = useMemo<Store>(
    () => ({
      ready, s: view, local, me, partner, lang, sync, update, setLocal, setLang, toast, toasts, dismissToast,
      snapshot, snapshots, restoreGift, rewrap, clearPlanning, restoreSnapshot,
      guest, enterGuest, leaveGuest,
    }),
    [ready, view, local, me, partner, lang, sync, update, setLocal, setLang, toast, toasts, dismissToast, snapshot, snapshots, restoreGift, rewrap, clearPlanning, restoreSnapshot, guest, enterGuest, leaveGuest],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * Merge after a conflict. Collections are merged so neither partner loses an
 * addition; for single values, the local (most recent) edit wins.
 */
function mergeShared(remote: SharedState, mine: SharedState): SharedState {
  const byId = <T extends { id: string; updatedAt?: string }>(a: T[], b: T[]) => {
    const map = new Map(a.map((x) => [x.id, x]));
    for (const x of b) {
      const r = map.get(x.id);
      if (!r || (x.updatedAt ?? "") >= (r.updatedAt ?? "")) map.set(x.id, x);
    }
    return [...map.values()];
  };
  const unionLists = (a: Record<string, string[]>, b: Record<string, string[]>) => {
    const out: Record<string, string[]> = { ...a };
    for (const [k, v] of Object.entries(b)) out[k] = [...new Set([...(a[k] ?? []), ...v])];
    return out;
  };
  return {
    ...remote,
    ...mine,
    hearts: unionLists(remote.hearts, mine.hearts),
    passes: unionLists(remote.passes ?? {}, mine.passes ?? {}),
    items: byId(remote.items, mine.items),
    boards: mergeBoards(remote.boards, mine.boards),
    memos: mergeMemos(remote.memos, mine.memos),
    packing: byId(remote.packing, mine.packing),
    inspo: byId(remote.inspo ?? [], mine.inspo ?? []),
    games: Object.fromEntries(
      [...new Set([...Object.keys(remote.games ?? {}), ...Object.keys(mine.games ?? {})])].map((k) => {
        const a = remote.games?.[k], b = mine.games?.[k];
        return [k, !a ? b! : !b ? a : (b.updatedAt >= a.updatedAt ? b : a)];
      }),
    ),
    itin: Object.fromEntries(
      [...new Set([...Object.keys(remote.itin ?? {}), ...Object.keys(mine.itin ?? {})])].map((k) => {
        const a = remote.itin?.[k], b = mine.itin?.[k];
        return [k, !a ? b! : !b ? a : (b.updatedAt >= a.updatedAt ? b : a)];
      }),
    ),
    activity: [...new Map([...mine.activity, ...remote.activity].map((a) => [a.at + a.who, a])).values()]
      .sort((x, y) => y.at.localeCompare(x.at))
      .slice(0, 60),
  };
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore outside StoreProvider");
  return v;
}

function cleanIds(s: SharedState): SharedState {
  const ok = (id: string) => !!BY_ID[id];
  const lists = (r: Record<string, string[]>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.filter(ok)]));
  const bad = s.shortlist.some((id) => !ok(id)) || s.choice.destIds.some((id) => !ok(id)) || Object.keys(s.hearts).some((id) => !ok(id)) ||
    Object.values(s.rankings).some((v) => v.some((id) => !ok(id))) || Object.values(s.vetoes).some((v) => v.some((id) => !ok(id)));
  if (!bad) return s;
  return {
    ...s,
    shortlist: s.shortlist.filter(ok),
    choice: { ...s.choice, destIds: s.choice.destIds.filter(ok) },
    hearts: Object.fromEntries(Object.entries(s.hearts).filter(([id]) => ok(id))),
    rankings: lists(s.rankings),
    vetoes: lists(s.vetoes),
  };
}
