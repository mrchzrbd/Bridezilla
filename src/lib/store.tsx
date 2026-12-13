"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Level } from "@/data/types";

export type Who = "sarah" | "cedric";
export type Vote = "yes" | "maybe" | "no";

export interface Profile {
  name: string;
  title: string;
  passports: string[]; // ISO2
  titre: { has: boolean; expiry: string };
  homeAirport: string;
  must: string;
  never: string;
}

export interface Trip {
  budget: number | null;
  startDate: string | null; // YYYY-MM-DD
  nights: number | null;
  level: Level;
}

export interface SavedItem {
  label: string;
  kind: string; // destination, see, eat, sleep, ...
  href: string;
  note?: string;
}

export interface State {
  active: Who;
  profiles: Record<Who, Profile>;
  trip: Trip;
  /** pages where the trip chips are switched off */
  chipsOff: Record<string, boolean>;
  hearts: Record<string, Partial<Record<Who, boolean>>>;
  saved: Record<string, SavedItem>;
  votes: Record<string, Partial<Record<Who, Vote>>>;
  vetoes: Record<string, boolean>;
  finalChoice: string | null;
  quizResult: string | null;
  checklist: Record<string, boolean>;
}

export const DEFAULT_STATE: State = {
  active: "sarah",
  profiles: {
    sarah: {
      name: "Sarah",
      title: "Bridezilla, Queen of the Honeymoon",
      passports: [],
      titre: { has: false, expiry: "" },
      homeAirport: "Paris (CDG / ORY)",
      must: "",
      never: "",
    },
    cedric: {
      name: "Cédric",
      title: "Chief Yes Officer",
      passports: [],
      titre: { has: false, expiry: "" },
      homeAirport: "Paris (CDG / ORY)",
      must: "",
      never: "",
    },
  },
  trip: { budget: null, startDate: null, nights: null, level: "mid" },
  chipsOff: {},
  hearts: {},
  saved: {},
  votes: {},
  vetoes: {},
  finalChoice: null,
  quizResult: null,
  checklist: {},
};

const KEY = "honeymoon-hub-v1";

interface Ctx {
  state: State;
  ready: boolean;
  set: (fn: (s: State) => State) => void;
  toggleHeart: (key: string, item: SavedItem) => boolean;
  isHearted: (key: string, who?: Who | "any") => boolean;
  vote: (destId: string, v: Vote) => void;
  toast: (msg: string) => void;
  toasts: { id: number; msg: string }[];
  /** trip values for a page, respecting its chip switch */
  tripFor: (page: string) => Trip & { on: boolean };
}

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(DEFAULT_STATE);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<State>;
        setState({
          ...DEFAULT_STATE,
          ...saved,
          profiles: {
            sarah: { ...DEFAULT_STATE.profiles.sarah, ...saved.profiles?.sarah },
            cedric: { ...DEFAULT_STATE.profiles.cedric, ...saved.profiles?.cedric },
          },
          trip: { ...DEFAULT_STATE.trip, ...saved.trip },
        });
      }
    } catch {
      /* first visit or private mode */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch {
        /* storage full or blocked */
      }
    }
  }, [state, ready]);

  const set = useCallback((fn: (s: State) => State) => setState(fn), []);

  const toast = useCallback((msg: string) => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const isHearted = useCallback(
    (key: string, who: Who | "any" = "any") => {
      const h = state.hearts[key];
      if (!h) return false;
      return who === "any" ? !!(h.sarah || h.cedric) : !!h[who];
    },
    [state.hearts],
  );

  const toggleHeart = useCallback(
    (key: string, item: SavedItem) => {
      const nowOn = !state.hearts[key]?.[state.active];
      setState((s) => {
        const who = s.active;
        const cur = s.hearts[key] ?? {};
        const next = { ...cur, [who]: nowOn };
        const hearts = { ...s.hearts, [key]: next };
        const saved = { ...s.saved, [key]: item };
        if (!next.sarah && !next.cedric) {
          delete hearts[key];
          delete saved[key];
        }
        return { ...s, hearts, saved };
      });
      return nowOn;
    },
    [state.hearts, state.active],
  );

  const vote = useCallback((destId: string, v: Vote) => {
    setState((s) => ({
      ...s,
      votes: { ...s.votes, [destId]: { ...s.votes[destId], [s.active]: v } },
    }));
  }, []);

  const tripFor = useCallback(
    (page: string) => ({ ...state.trip, on: !state.chipsOff[page] }),
    [state.trip, state.chipsOff],
  );

  const value = useMemo(
    () => ({ state, ready, set, toggleHeart, isHearted, vote, toast, toasts, tripFor }),
    [state, ready, set, toggleHeart, isHearted, vote, toast, toasts, tripFor],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useStore outside StoreProvider");
  return c;
}

/** month (1-12) of the trip start, if set */
export function tripMonth(t: Trip) {
  return t.startDate ? Number(t.startDate.slice(5, 7)) : null;
}
