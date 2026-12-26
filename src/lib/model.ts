import { GIFT } from "@/config/gift";
import type { Level } from "@/data/types";
import type { Board, Memo } from "./boards";

export type Lang = "en" | "fr";
export type Localized = { en: string; fr: string };

export interface Traveller {
  id: string;
  name: string;
  nickname: Localized;
  role: "bride" | "groom" | "partner";
  language: Lang;
  /** departure */
  homeCity: string;
  airport: string;
  /** documents: nationalities as ISO2, never passport numbers */
  nationalities: string[];
  passportExpiry: string; // YYYY-MM
  titre: { has: boolean; kind: string; expiry: string }; // expiry YYYY-MM
  vaccinations: string;
  diet: string;
  longFlights: "fine" | "prefer-short" | "avoid";
  must: string[];
  never: string[];
}

export const STAGES = ["dream", "narrow", "choose", "plan", "ready"] as const;
export type Stage = (typeof STAGES)[number];

export const ITEM_KINDS = ["flight", "stay", "transfer", "activity", "food", "insurance", "document", "other"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const ITEM_STATUSES = ["idea", "shortlisted", "chosen", "booked", "confirmed"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export interface PlanItem {
  id: string;
  kind: ItemKind;
  title: string;
  status: ItemStatus;
  destId?: string;
  date?: string; // YYYY-MM-DD
  endDate?: string;
  time?: string; // HH:MM
  cost?: number; // EUR total for the couple
  paid?: number;
  link?: string;
  ref?: string;
  address?: string;
  lat?: number;
  lon?: number;
  notes?: string;
  likes: string[]; // traveller ids who agree
  createdBy: string;
  updatedAt: string;
}

export interface PackItem {
  id: string;
  label: string;
  group: string;
  who: string; // traveller id or "both"
  done: boolean;
}

export interface ActivityEntry {
  at: string;
  who: string;
  text: Localized;
}

export interface TripSettings {
  start: string | null; // YYYY-MM-DD
  nights: number;
  flexible: boolean;
  budget: number;
  level: Level;
}

/** Shared between both partners (synced). */
export interface SharedState {
  v: 2;
  giftOpenedAt: string | null;
  reviewedAt: string | null;
  wedding: { date: string; place: string };
  travellers: Traveller[];
  trip: TripSettings;
  hearts: Record<string, string[]>; // destId -> traveller ids
  passes: Record<string, string[]>; // destId -> traveller ids who swiped "not for us"
  shortlist: string[];
  rankings: Record<string, string[]>; // traveller id -> destIds best first
  vetoes: Record<string, string[]>; // traveller id -> destIds
  notes: Record<string, string>; // destId -> note
  choice: { destIds: string[]; lockedAt: string | null; lockedBy: string | null };
  items: PlanItem[];
  packing: PackItem[];
  tasks: Record<string, { done: boolean; by: string; at: string }>;
  activity: ActivityEntry[];
  /** Planner: Trello-style boards and the sticky-notes wall */
  boards: Board[];
  memos: Memo[];
  /** Inspiration wall: links they paste (TikTok, YouTube, Instagram, Maps, reviews), optionally tied to a place */
  inspo?: InspoItem[];
  /** day-by-day plans the couple edited, per destination */
  itin?: Record<string, DayPlan>;
  /** trips the couple built themselves from any places (id "t-…") */
  trips?: Record<string, import("./trips").TripPlan>;
  /** Together games, one entry per traveller (each only writes their own) */
  games?: Record<string, GamesMine>;
}

/** One partner's game answers and scores. */
export interface GamesMine {
  updatedAt: string;
  /** This or That: question id -> "a" | "b" */
  tot?: Record<string, "a" | "b">;
  /** This or That, round 2: my guesses of my partner's answers */
  guess?: Record<string, "a" | "b">;
  /** Dream bracket: last champion and finalists */
  bracket?: { champion: string; final: string[]; size: number; at: string };
  /** Guess the place: best score out of 10, and plays */
  quiz?: { best: number; plays: number; last: number };
  /** Spin the wheel: last landing */
  spin?: { destId: string; at: string };
  /** Higher or lower: best streak */
  hilo?: { best: number; plays: number };
}

export interface DaySlot { am?: string; pm?: string; eve?: string }
export interface DayPlan { nights: number; days: DaySlot[]; updatedAt: string }

export interface InspoItem {
  id: string;
  url: string;
  destId: string | null;
  by: string;
  at: string;
  updatedAt?: string;
  deleted?: boolean;
}

/** Per device only. */
export interface LocalState {
  me: string | null; // traveller id using this device
  lastSeen: string | null;
  ui: Record<string, unknown>;
}

function travellerFromGift(t: (typeof GIFT.travellers)[number]): Traveller {
  return {
    id: t.id,
    name: t.name,
    nickname: { ...t.nickname },
    role: t.role,
    language: t.language,
    homeCity: GIFT.home.city,
    airport: GIFT.home.airports[0] ?? "CDG",
    nationalities: [...t.nationalities],
    passportExpiry: "",
    titre: { has: t.titreDeSejour, kind: "", expiry: "" },
    vaccinations: "",
    diet: "",
    longFlights: "fine",
    must: [],
    never: [],
  };
}

/** The "status quo": Marc's gift setup. */
export function giftSetup(): Pick<SharedState, "wedding" | "travellers" | "trip"> {
  return {
    wedding: { ...GIFT.wedding },
    travellers: GIFT.travellers.map(travellerFromGift),
    trip: {
      start: GIFT.trip.earliestStart,
      nights: GIFT.trip.nights,
      flexible: true,
      budget: GIFT.trip.budget,
      level: "mid",
    },
  };
}

export function emptyPlanning(): Omit<SharedState, "v" | "giftOpenedAt" | "reviewedAt" | "wedding" | "travellers" | "trip"> {
  return {
    hearts: {},
    passes: {},
    shortlist: [],
    rankings: {},
    vetoes: {},
    notes: {},
    choice: { destIds: [], lockedAt: null, lockedBy: null },
    items: [],
    packing: [],
    tasks: {},
    activity: [],
    boards: [],
    memos: [],
    games: {},
  };
}

export function initialShared(): SharedState {
  return { v: 2, giftOpenedAt: null, reviewedAt: null, ...giftSetup(), ...emptyPlanning() };
}

export const GUEST_ID = "guest";

/** Someone who only wants to look around: one traveller, never the couple's names or papers. */
export function guestSetup(lang: Lang = "fr"): Pick<SharedState, "wedding" | "travellers" | "trip"> {
  const base = giftSetup();
  return {
    ...base,
    travellers: [
      {
        ...base.travellers[0],
        id: GUEST_ID,
        name: lang === "fr" ? "Invité" : "Guest",
        nickname: { en: "Just looking around", fr: "En visite" },
        role: "partner",
        language: lang,
        nationalities: ["FR"],
        titre: { has: false, kind: "", expiry: "" },
      },
    ],
  };
}

/** A guest's own space: no gift reveal, no setup review, nothing from the couple's planning. */
export function guestShared(lang: Lang = "fr"): SharedState {
  const now = new Date().toISOString();
  return { ...initialShared(), ...guestSetup(lang), giftOpenedAt: now, reviewedAt: now };
}

export const INITIAL_LOCAL: LocalState = { me: null, lastSeen: null, ui: {} };

export function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

/** Where the couple stands in the funnel, computed from what they did. */
export function currentStage(s: SharedState): Stage {
  if (s.choice.lockedAt) {
    const bookable = s.items.filter((i) => ["flight", "stay"].includes(i.kind));
    const allBooked = bookable.length >= 2 && bookable.filter((i) => i.status !== "idea" && i.status !== "shortlisted").every((i) => i.status === "booked" || i.status === "confirmed");
    return allBooked && bookable.some((i) => i.kind === "flight" && (i.status === "booked" || i.status === "confirmed")) ? "ready" : "plan";
  }
  const ranked = s.travellers.filter((t) => (s.rankings[t.id] ?? []).length > 0).length;
  if (s.shortlist.length >= 2 && ranked === s.travellers.length) return "choose";
  if (Object.keys(s.hearts).length >= 1 || s.shortlist.length) return "narrow";
  return "dream";
}

export const STAGE_LABEL: Record<Stage, Localized & { hint: Localized }> = {
  dream: { en: "Dream", fr: "Rêver", hint: { en: "Browse everything and heart what makes you smile", fr: "Parcourez tout et mettez un cœur à ce qui vous fait envie" } },
  narrow: { en: "Narrow down", fr: "Affiner", hint: { en: "Shortlist, then each rank your favourites privately", fr: "Faites une sélection, puis classez chacun vos favoris en secret" } },
  choose: { en: "Choose", fr: "Choisir", hint: { en: "Compare side by side and lock in the destination", fr: "Comparez côte à côte et validez la destination" } },
  plan: { en: "Plan every detail", fr: "Tout organiser", hint: { en: "Flights, stays, days and bookings on one board", fr: "Vols, hébergements, journées et réservations sur un seul tableau" } },
  ready: { en: "Ready", fr: "Prêts", hint: { en: "Everything booked: documents, packing and countdown", fr: "Tout est réservé : documents, valise et compte à rebours" } },
};
