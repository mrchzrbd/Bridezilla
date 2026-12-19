import type { Lang } from "./model";

/* ------------------------------------------------------------------ */
/*  Planner data: boards → lists → cards, plus a wall of sticky notes  */
/* ------------------------------------------------------------------ */

export const LABEL_COLORS = ["sage", "clay", "ochre", "sky", "plum", "brick", "ink"] as const;
export type LabelColor = (typeof LABEL_COLORS)[number];
export const LABEL_HEX: Record<LabelColor, { bg: string; fg: string; solid: string }> = {
  sage: { bg: "#e5eada", fg: "#39432b", solid: "#758a52" },
  clay: { bg: "#f6e0d3", fg: "#5f3020", solid: "#c2643c" },
  ochre: { bg: "#f8f0de", fg: "#6e4f12", solid: "#b7862c" },
  sky: { bg: "#dfeaf0", fg: "#24485a", solid: "#4f86a3" },
  plum: { bg: "#ece0ea", fg: "#4e2a48", solid: "#8a5480" },
  brick: { bg: "#f8e6e2", fg: "#7a2a20", solid: "#a63d2f" },
  ink: { bg: "#e6e4de", fg: "#1e2219", solid: "#1e2219" },
};

/** Board backgrounds, all from Marc's list of 22. */
export const BOARD_BGS = [
  "grain-sage", "grain-clay", "felt", "fluted", "thermal", "ripples", "graphite", "blueprint",
  "paper", "contour", "sky", "mosaic", "stipple", "dots", "iridescent", "ascii",
] as const;
export type BoardBg = (typeof BOARD_BGS)[number];
export const BG_NAME: Record<BoardBg, [string, string]> = {
  "grain-sage": ["Grainy sage", "Sauge granuleux"],
  "grain-clay": ["Grainy terracotta", "Terracotta granuleux"],
  felt: ["Felt", "Feutrine"],
  fluted: ["Fluted glass", "Verre cannelé"],
  thermal: ["Thermal", "Thermique"],
  ripples: ["Water ripples", "Ondes sur l'eau"],
  graphite: ["Speckled graphite", "Graphite moucheté"],
  blueprint: ["Blueprint", "Plan d'architecte"],
  paper: ["Paper", "Papier"],
  contour: ["Contour lines", "Courbes de niveau"],
  sky: ["Cloud sky", "Ciel nuageux"],
  mosaic: ["Pixel mosaic", "Mosaïque"],
  stipple: ["Stippled", "Pointillé"],
  dots: ["Dot grid", "Grille de points"],
  iridescent: ["Iridescent", "Irisé"],
  ascii: ["ASCII", "ASCII"],
};
/** Backgrounds dark enough to need light header text. */
export const DARK_BGS = new Set<BoardBg>(["grain-sage", "grain-clay", "felt", "thermal", "graphite", "blueprint", "fluted", "mosaic"]);

export interface BoardLabel { id: string; name: string; color: LabelColor }
export interface CheckItem { id: string; text: string; done: boolean }
export interface CardComment { id: string; who: string; at: string; text: string }

export interface BoardCard {
  id: string;
  listId: string;
  order: number;
  title: string;
  desc?: string;
  labels: string[];
  members: string[];
  due?: string; // YYYY-MM-DD
  complete?: boolean;
  checklist: CheckItem[];
  comments: CardComment[];
  link?: string;
  cost?: number;
  cover?: LabelColor | null;
  destId?: string;
  votes: string[];
  /** 0 none · 1 low · 2 medium · 3 high · 4 urgent */
  priority?: 0 | 1 | 2 | 3 | 4;
  /** false = the date never pushes the priority up. Default on. */
  autoPrio?: boolean;
  /** Cards (same board) this one is waiting on. */
  blockedBy?: string[];
  archived?: boolean;
  deleted?: boolean;
  createdBy: string;
  updatedAt: string;
}

export interface BoardList {
  id: string;
  name: string;
  order: number;
  done?: boolean;
  /** How the list orders itself. Default: by priority (manual for the "done" list). */
  sort?: "priority" | "due" | "manual";
  /** Most cards you want in here at once. */
  limit?: number;
  collapsed?: boolean;
  deleted?: boolean;
  updatedAt: string;
}

export interface Board {
  id: string;
  name: string;
  emoji: string;
  bg: BoardBg;
  starred: boolean;
  lists: BoardList[];
  cards: BoardCard[];
  labels: BoardLabel[];
  deleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export const MEMO_COLORS = ["butter", "blush", "mint", "sky", "lilac", "paper"] as const;
export type MemoColor = (typeof MEMO_COLORS)[number];
export const MEMO_HEX: Record<MemoColor, string> = {
  butter: "#f7ecc2",
  blush: "#f6d9cc",
  mint: "#dce8cf",
  sky: "#d7e6ee",
  lilac: "#e6dcea",
  paper: "#fbf8f2",
};
export interface Memo { id: string; text: string; color: MemoColor; pinned: boolean; who: string; tilt: number; deleted?: boolean; updatedAt: string }

/* ------------------------------------------------------------------ */
/*  Templates                                                          */
/* ------------------------------------------------------------------ */
export const TEMPLATES = ["honeymoon", "wedding-week", "budget", "ideas", "gifts", "blank"] as const;
export type TemplateId = (typeof TEMPLATES)[number];

type T = [string, string];
interface Tpl {
  name: T;
  emoji: string;
  bg: BoardBg;
  blurb: T;
  lists: { name: T; done?: boolean }[];
  labels: { name: T; color: LabelColor }[];
  cards: { list: number; title: T; labels?: number[]; dueOffset?: number; check?: T[]; desc?: T; prio?: 0 | 1 | 2 | 3 | 4; after?: number[] }[];
}

const DEFAULT_LABELS: Tpl["labels"] = [
  { name: ["Flights", "Vols"], color: "sky" },
  { name: ["Stay", "Hébergement"], color: "sage" },
  { name: ["Experiences", "Expériences"], color: "ochre" },
  { name: ["Admin", "Paperasse"], color: "plum" },
  { name: ["Money", "Argent"], color: "clay" },
  { name: ["Just us", "Rien qu'à nous"], color: "brick" },
];

export const TPL: Record<TemplateId, Tpl> = {
  honeymoon: {
    name: ["Honeymoon plan", "Plan lune de miel"],
    emoji: "🌴",
    bg: "grain-sage",
    blurb: ["Everything from idea to boarding", "Tout, de l'idée à l'embarquement"],
    lists: [
      { name: ["Ideas", "Idées"] },
      { name: ["To do", "À faire"] },
      { name: ["Doing", "En cours"] },
      { name: ["Booked", "Réservé"], done: true },
    ],
    labels: DEFAULT_LABELS,
    cards: [
      { list: 0, title: ["Swipe through places together", "Swiper les destinations ensemble"], labels: [2], check: [["Sarah swipes", "Sarah swipe"], ["Cédric swipes", "Cédric swipe"], ["Look at our matches", "Regarder nos matchs"]] },
      { list: 0, title: ["Surprise dinner on night one", "Dîner surprise le premier soir"], labels: [2] },
      { list: 1, title: ["Agree on the budget", "Se mettre d'accord sur le budget"], labels: [4], prio: 3, dueOffset: -200 },
      { list: 1, title: ["Lock in the destination", "Valider la destination"], prio: 4, dueOffset: -180, check: [["Shortlist 3 places", "Garder 3 destinations"], ["Each rank them", "Chacun les classe"], ["Decide", "Décider"]] },
      { list: 1, title: ["Book the flights", "Réserver les vols"], labels: [0], prio: 3, after: [3], dueOffset: -150, check: [["Names exactly as on passports", "Noms exacts comme sur les passeports"], ["Seats together", "Sièges côte à côte"], ["Bags included?", "Bagages inclus ?"]] },
      { list: 1, title: ["Book every night's stay", "Réserver toutes les nuits"], labels: [1], prio: 3, after: [3], dueOffset: -140 },
      { list: 1, title: ["Travel insurance", "Assurance voyage"], labels: [3], prio: 1, after: [4], dueOffset: -120 },
      { list: 1, title: ["Check passports and titre de séjour", "Vérifier passeports et titre de séjour"], labels: [3], dueOffset: -150, check: [["Sarah", "Sarah"], ["Cédric", "Cédric"]] },
      { list: 1, title: ["Tell every hotel it's our honeymoon", "Dire à chaque hôtel que c'est notre lune de miel"], labels: [1], dueOffset: -30 },
    ],
  },
  "wedding-week": {
    name: ["Wedding → honeymoon", "Du mariage à la lune de miel"],
    emoji: "💍",
    bg: "paper",
    blurb: ["The handover week nobody plans", "La semaine que personne n'organise"],
    lists: [
      { name: ["Before the wedding", "Avant le mariage"] },
      { name: ["Wedding day", "Jour J"] },
      { name: ["Day after", "Lendemain"] },
      { name: ["Done", "Fait"], done: true },
    ],
    labels: DEFAULT_LABELS,
    cards: [
      { list: 0, title: ["Pack the honeymoon bags", "Faire les valises de la lune de miel"], dueOffset: -5 },
      { list: 0, title: ["Give someone the spare keys", "Confier un double des clés"], dueOffset: -3 },
      { list: 0, title: ["Print or download every booking", "Imprimer ou télécharger chaque réservation"], labels: [3], dueOffset: -3 },
      { list: 1, title: ["Who takes the dress and suit home?", "Qui ramène la robe et le costume ?"] },
      { list: 1, title: ["Who keeps the gifts and cards safe?", "Qui garde les cadeaux et les cartes ?"] },
      { list: 2, title: ["Brunch with the family", "Brunch avec la famille"] },
      { list: 2, title: ["Taxi to the airport", "Taxi pour l'aéroport"], labels: [0] },
    ],
  },
  budget: {
    name: ["Payments", "Paiements"],
    emoji: "💶",
    bg: "blueprint",
    blurb: ["Deposits, balances, who paid", "Acomptes, soldes, qui a payé"],
    lists: [
      { name: ["To pay", "À payer"] },
      { name: ["Deposit paid", "Acompte versé"] },
      { name: ["Paid in full", "Payé"], done: true },
    ],
    labels: DEFAULT_LABELS,
    cards: [],
  },
  ideas: {
    name: ["Ideas & inspiration", "Idées et inspiration"],
    emoji: "✨",
    bg: "iridescent",
    blurb: ["Restaurants, photos, little moments", "Restos, photos, petits moments"],
    lists: [
      { name: ["Restaurants", "Restaurants"] },
      { name: ["Experiences", "Expériences"] },
      { name: ["Photos to take", "Photos à prendre"] },
      { name: ["Loved it", "Adoré"], done: true },
    ],
    labels: DEFAULT_LABELS,
    cards: [
      { list: 2, title: ["Sunrise on the first morning", "Lever de soleil le premier matin"] },
      { list: 2, title: ["Same pose as the wedding photo", "La même pose que la photo du mariage"] },
    ],
  },
  gifts: {
    name: ["Thank-yous & gifts", "Remerciements et cadeaux"],
    emoji: "💌",
    bg: "grain-clay",
    blurb: ["Who gave what, cards to send", "Qui a offert quoi, cartes à envoyer"],
    lists: [
      { name: ["Received", "Reçu"] },
      { name: ["Card written", "Carte écrite"] },
      { name: ["Sent", "Envoyé"], done: true },
    ],
    labels: DEFAULT_LABELS,
    cards: [{ list: 0, title: ["Souvenir for Marc 😉", "Souvenir pour Marc 😉"] }],
  },
  blank: {
    name: ["New board", "Nouveau tableau"],
    emoji: "📌",
    bg: "dots",
    blurb: ["Start from nothing", "Partir de zéro"],
    lists: [
      { name: ["To do", "À faire"] },
      { name: ["Doing", "En cours"] },
      { name: ["Done", "Fait"], done: true },
    ],
    labels: DEFAULT_LABELS,
    cards: [],
  },
};

function rid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

function addDays(iso: string, n: number) {
  return new Date(new Date(iso + "T12:00:00").getTime() + n * 86400000).toISOString().slice(0, 10);
}

/**
 * Build a board from a template. The honeymoon board uses a fixed id so if
 * both partners open the Planner for the first time at once, the merge keeps one.
 */
export function boardFromTemplate(tpl: TemplateId, lang: Lang, me: string, tripStart: string | null, id?: string): Board {
  const t = TPL[tpl];
  const L = (x: T) => (lang === "fr" ? x[1] : x[0]);
  const now = new Date().toISOString();
  const lists: BoardList[] = t.lists.map((l, i) => ({ id: `${id ?? tpl}-l${i}`, name: L(l.name), order: i, done: l.done, updatedAt: now }));
  const labels: BoardLabel[] = t.labels.map((l, i) => ({ id: `lb${i}`, name: L(l.name), color: l.color }));
  const cards: BoardCard[] = t.cards.map((c, i) => ({
    id: `${id ?? tpl}-c${i}`,
    listId: lists[c.list].id,
    order: i,
    title: L(c.title),
    desc: c.desc ? L(c.desc) : undefined,
    labels: (c.labels ?? []).map((n) => labels[n].id),
    members: [],
    due: c.dueOffset != null && tripStart ? addDays(tripStart, c.dueOffset) : undefined,
    checklist: (c.check ?? []).map((x, j) => ({ id: `k${j}`, text: L(x), done: false })),
    comments: [],
    votes: [],
    priority: c.prio,
    blockedBy: c.after?.map((n) => `${id ?? tpl}-c${n}`),
    createdBy: me,
    updatedAt: now,
  }));
  return { id: id ?? rid(), name: L(t.name), emoji: t.emoji, bg: t.bg, starred: tpl === "honeymoon", lists, cards, labels, createdAt: now, updatedAt: now };
}

export const HONEYMOON_BOARD_ID = "honeymoon";

/* ------------------------------------------------------------------ */
/*  Merge (two phones editing at once)                                 */
/* ------------------------------------------------------------------ */
function newer<T extends { id: string; updatedAt: string }>(a: T[], b: T[]) {
  const map = new Map(a.map((x) => [x.id, x]));
  for (const x of b) {
    const r = map.get(x.id);
    if (!r || x.updatedAt >= r.updatedAt) map.set(x.id, x);
  }
  return [...map.values()];
}

export function mergeBoards(remote: Board[] = [], mine: Board[] = []): Board[] {
  const map = new Map(remote.map((b) => [b.id, b]));
  for (const b of mine) {
    const r = map.get(b.id);
    if (!r) {
      map.set(b.id, b);
      continue;
    }
    const meta = b.updatedAt >= r.updatedAt ? b : r;
    map.set(b.id, {
      ...meta,
      lists: newer(r.lists, b.lists),
      cards: newer(r.cards, b.cards),
      labels: meta.labels,
      updatedAt: meta.updatedAt,
    });
  }
  return [...map.values()];
}

export function mergeMemos(remote: Memo[] = [], mine: Memo[] = []) {
  return newer(remote, mine);
}

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */
export function dueState(c: Pick<BoardCard, "due" | "complete">): "done" | "late" | "soon" | "later" | null {
  if (!c.due) return null;
  if (c.complete) return "done";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const d = new Date(c.due + "T00:00:00");
  const days = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (days < 0) return "late";
  if (days <= 7) return "soon";
  return "later";
}

export const liveLists = (b: Board) => b.lists.filter((l) => !l.deleted).sort((x, y) => x.order - y.order);
export const liveCards = (b: Board, listId?: string) =>
  b.cards.filter((c) => !c.deleted && !c.archived && (!listId || c.listId === listId)).sort((x, y) => x.order - y.order);

export const bgClass = (bg: BoardBg) => (bg === "contour" ? "bg-contour" : `bbg-${bg}`);
