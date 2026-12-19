import type { BoardLabel } from "./boards";
import type { Prio } from "./priority";

/* ------------------------------------------------------------------ */
/*  Type a whole card in one line:                                     */
/*    "Book the riad !! @sarah #stay 12/03 400€"                       */
/*  !, !!, !!! or !urgent/!high/!med/!low → priority                   */
/*  @name → who · #label → label · dates · €amount → cost              */
/* ------------------------------------------------------------------ */

export interface Parsed {
  title: string;
  priority?: Prio;
  members: string[];
  labels: string[];
  due?: string;
  cost?: number;
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const PRIO_WORDS: Record<string, Prio> = {
  urgent: 4, urgente: 4, asap: 4,
  high: 3, haute: 3, important: 3,
  med: 2, medium: 2, moyenne: 2, moy: 2,
  low: 1, basse: 1, later: 1,
};

const WEEKDAYS: Record<string, number> = {
  sunday: 0, dimanche: 0, monday: 1, lundi: 1, tuesday: 2, mardi: 2, wednesday: 3, mercredi: 3,
  thursday: 4, jeudi: 4, friday: 5, vendredi: 5, saturday: 6, samedi: 6,
};

function parseDate(tok: string, today: Date): string | null {
  const t = fold(tok);
  const d = new Date(today);
  d.setHours(12, 0, 0, 0);
  if (t === "today" || t === "aujourdhui" || t === "auj") return iso(d);
  if (t === "tomorrow" || t === "demain" || t === "tmrw") return iso(new Date(d.getTime() + 86400000));
  let m = t.match(/^\+(\d{1,3})([dwmjs])$/); // +3d, +2w, +1m, +3j, +2s
  if (m) {
    const n = Number(m[1]);
    if (m[2] === "m") d.setMonth(d.getMonth() + n);
    else d.setDate(d.getDate() + n * (m[2] === "w" || m[2] === "s" ? 7 : 1));
    return iso(d);
  }
  if (t in WEEKDAYS) {
    const diff = (WEEKDAYS[t] - d.getDay() + 7) % 7 || 7;
    return iso(new Date(d.getTime() + diff * 86400000));
  }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return t;
  m = t.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?$/); // day/month first, as in France
  if (m) {
    const day = Number(m[1]);
    const mon = Number(m[2]) - 1;
    if (day < 1 || day > 31 || mon < 0 || mon > 11) return null;
    let y = m[3] ? Number(m[3].length === 2 ? "20" + m[3] : m[3]) : d.getFullYear();
    let out = new Date(y, mon, day, 12);
    if (!m[3] && out < d) out = new Date(++y, mon, day, 12);
    return iso(out);
  }
  return null;
}

export function parseQuickAdd(input: string, people: { id: string; name: string }[], labels: BoardLabel[], today = new Date()): Parsed {
  const out: Parsed = { title: "", members: [], labels: [] };
  const keep: string[] = [];
  for (const tok of input.trim().split(/\s+/)) {
    if (!tok) continue;
    // priority
    if (/^!{1,3}$/.test(tok)) {
      out.priority = (tok.length + 1) as Prio; // ! medium, !! high, !!! urgent
      continue;
    }
    const pw = tok.match(/^!(\p{L}+)$/u);
    if (pw && fold(pw[1]) in PRIO_WORDS) {
      out.priority = PRIO_WORDS[fold(pw[1])];
      continue;
    }
    // person
    const at = tok.match(/^@(\p{L}[\p{L}-]*)$/u);
    if (at) {
      const hit = people.find((p) => fold(p.name).startsWith(fold(at[1])));
      if (hit) {
        if (!out.members.includes(hit.id)) out.members.push(hit.id);
        continue;
      }
    }
    // label
    const hash = tok.match(/^#(\p{L}[\p{L}\d-]*)$/u);
    if (hash) {
      const hit = labels.find((l) => fold(l.name).startsWith(fold(hash[1])));
      if (hit) {
        if (!out.labels.includes(hit.id)) out.labels.push(hit.id);
        continue;
      }
    }
    // money
    const eur = tok.match(/^(?:€(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)€)$/);
    if (eur) {
      out.cost = Number((eur[1] ?? eur[2]).replace(",", "."));
      continue;
    }
    // date
    const d = parseDate(tok, today);
    if (d && !out.due) {
      out.due = d;
      continue;
    }
    keep.push(tok);
  }
  out.title = keep.join(" ");
  return out;
}
