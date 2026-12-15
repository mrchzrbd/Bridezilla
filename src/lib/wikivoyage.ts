export type ListingKind = "see" | "do" | "eat" | "drink" | "buy" | "sleep";
export const LISTING_KINDS: ListingKind[] = ["see", "do", "eat", "drink", "buy", "sleep"];

export interface Listing {
  kind: ListingKind;
  name: string;
  alt?: string;
  description: string;
  price?: string;
  hours?: string;
  address?: string;
  url?: string;
  lat?: number;
  lon?: number;
  /** Commons file name of the listing's own photo */
  image?: string;
  /** Wikidata item, used to find a photo when the guide has none */
  wikidata?: string;
  /** price band from the guide's own sub-heading (Sleep and Eat sections) */
  tier?: "budget" | "mid" | "splurge";
  /** the guide page it came from */
  page: string;
}

/** "Budget", "Mid-range", "Splurge" and their usual variants. */
function tierOf(heading: string): Listing["tier"] {
  const h = heading.toLowerCase();
  if (/splurge|luxury|upscale|high[- ]end|top end|expensive/.test(h)) return "splurge";
  if (/mid|moderate|middle/.test(h)) return "mid";
  if (/budget|cheap|inexpensive|backpack|hostel/.test(h)) return "budget";
  return undefined;
}

/** Index of the "}}" that closes the template opened at `start` (pointing at "{{"). */
function closeOf(text: string, start: number) {
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    const two = text[i] + text[i + 1];
    if (two === "{{") {
      depth++;
      i++;
    } else if (two === "}}") {
      depth--;
      i++;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

/** Split template body on "|" that are not inside [[...]] or {{...}}. */
function splitParams(body: string) {
  const parts: string[] = [];
  let depthLink = 0, depthTpl = 0, cur = "";
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === "[[") { depthLink++; cur += two; i++; continue; }
    if (two === "]]") { depthLink--; cur += two; i++; continue; }
    if (two === "{{") { depthTpl++; cur += two; i++; continue; }
    if (two === "}}") { depthTpl--; cur += two; i++; continue; }
    if (body[i] === "|" && depthLink === 0 && depthTpl === 0) { parts.push(cur); cur = ""; continue; }
    cur += body[i];
  }
  parts.push(cur);
  return parts;
}

/** Wiki markup to plain text. */
export function plain(s: string) {
  let t = s;
  t = t.replace(/<ref[^>]*\/>/gi, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");
  t = t.replace(/<!--[\s\S]*?-->/g, "");
  // drop file and image links entirely
  t = t.replace(/\[\[(?:File|Image):[^\]]*(?:\[\[[^\]]*\]\][^\]]*)*\]\]/gi, "");
  // keep the text of simple templates we know, drop the rest
  for (let k = 0; k < 3; k++) {
    t = t.replace(/\{\{(?:nowrap|small|lang\|[a-z-]+)\|([^{}]*)\}\}/gi, "$1");
    t = t.replace(/\{\{[^{}]*\}\}/g, "");
  }
  t = t.replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1").replace(/\[\[([^\]]*)\]\]/g, "$1");
  t = t.replace(/\[(https?:[^\s\]]+)\s+([^\]]+)\]/g, "$2").replace(/\[(https?:[^\s\]]+)\]/g, "");
  t = t.replace(/'''?/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ");
  return t.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim();
}

export function parseListings(wikitext: string, page: string): Listing[] {
  const out: Listing[] = [];
  // sub-headings (=== Budget ===) give the price band of the listings under them
  const heads: { at: number; level: number; title: string }[] = [];
  const hre = /^(={2,4})\s*([^=\n]+?)\s*\1\s*$/gm;
  let h: RegExpExecArray | null;
  while ((h = hre.exec(wikitext))) heads.push({ at: h.index, level: h[1].length, title: h[2] });
  const tierAt = (pos: number) => {
    for (let i = heads.length - 1; i >= 0; i--) {
      if (heads[i].at > pos) continue;
      if (heads[i].level <= 2) return undefined;
      const t = tierOf(heads[i].title);
      if (t) return t;
    }
    return undefined;
  };
  const re = /\{\{\s*(see|do|eat|drink|buy|sleep|listing)\s*[|}\n]/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(wikitext))) {
    const start = m.index;
    const end = closeOf(wikitext, start);
    if (end < 0) break;
    const body = wikitext.slice(start + 2, end - 2);
    re.lastIndex = end;
    const [head, ...rest] = splitParams(body);
    const p: Record<string, string> = {};
    for (const part of rest) {
      const eq = part.indexOf("=");
      if (eq < 0) continue;
      p[part.slice(0, eq).trim().toLowerCase()] = part.slice(eq + 1).trim();
    }
    let kind = head.trim().toLowerCase();
    if (kind === "listing") kind = (p.type || "").toLowerCase();
    if (!(LISTING_KINDS as string[]).includes(kind)) continue;
    const name = plain(p.name || "");
    if (!name) continue;
    const lat = Number(p.lat), lon = Number(p.long ?? p.lon);
    out.push({
      kind: kind as ListingKind,
      name,
      alt: plain(p.alt || "") || undefined,
      description: plain(p.content || p.description || ""),
      price: plain(p.price || "") || undefined,
      hours: plain(p.hours || "") || undefined,
      address: plain(p.address || "") || undefined,
      url: /^https?:\/\//.test(p.url || "") ? p.url : undefined,
      lat: Number.isFinite(lat) && p.lat ? lat : undefined,
      lon: Number.isFinite(lon) && (p.long || p.lon) ? lon : undefined,
      image: (p.image || "").replace(/^(File|Image):/i, "").trim() || undefined,
      wikidata: /^Q\d+$/.test((p.wikidata || "").trim()) ? p.wikidata.trim() : undefined,
      tier: kind === "sleep" || kind === "eat" ? tierAt(start) : undefined,
      page,
    });
  }
  return out;
}

/** Plain text of named level-2 sections, such as "Get in" or "Stay safe". */
export function sections(wikitext: string, names: string[]) {
  const res: Record<string, string> = {};
  const parts = wikitext.split(/^==([^=].*?)==\s*$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const title = parts[i].trim();
    if (!names.some((n) => n.toLowerCase() === title.toLowerCase())) continue;
    // drop listings and sub-headings, keep prose paragraphs
    let body = parts[i + 1] ?? "";
    body = body.replace(/^===+.*?===+\s*$/gm, "\n");
    const paras = body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p && !p.startsWith("{{") && !p.startsWith("*") && !p.startsWith("|") && !p.startsWith("!"))
      .map(plain)
      .filter((p) => p.length > 40);
    res[title] = paras.slice(0, 4).join("\n\n");
  }
  return res;
}

/** First prose paragraph before the first heading. */
export function lead(wikitext: string) {
  const before = wikitext.split(/^==/m)[0];
  const paras = before
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !/^\{\{[\s\S]*\}\}$/.test(p) && !p.startsWith("[[File") && !p.startsWith("[[Image"))
    .map(plain)
    .filter((p) => p.length > 40);
  return paras.slice(0, 2).join("\n\n");
}

/**
 * Region and country pages have few listings. Their "Cities" and "Other destinations"
 * sections are bullet lists of places with a one-line description (kept as "see" ideas),
 * and their "Do" section is often plain bullets of activities (kept as "do" ideas).
 */
export function destinationBullets(wikitext: string, page: string): Listing[] {
  const out: Listing[] = [];
  const towns: Listing[] = [];
  const parts = wikitext.replace(/&mdash;|&ndash;/g, "—").split(/^==([^=].*?)==\s*$/m);
  for (let i = 1; i < parts.length; i += 2) {
    const title = parts[i].trim().toLowerCase();
    const body = (parts[i + 1] ?? "").replace(/<!--[\s\S]*?-->/g, "");
    const lines = body.split("\n").filter((l) => /^\*[^*]/.test(l) && !/\{\{\s*(see|do|eat|drink|buy|sleep|listing)\b/i.test(l));
    if (["cities", "other destinations", "towns", "islands", "destinations"].includes(title)) {
      for (const line of lines) {
        const raw = line.replace(/^\*\s*/, "");
        const named = /name\s*=\s*\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/i.exec(raw) ?? /^\s*\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/.exec(raw);
        if (!named) continue;
        const name = plain((named[2] ?? named[1]).trim());
        const rest = raw.replace(/^\s*\{\{[^{}]*\}\}/, "").replace(/^\s*\[\[[^\]]*\]\]/, "");
        const description = plain(rest.replace(/^[^—–,:-]*?(?:\s[—–-]\s?|—|–|,|:)\s*/, ""));
        if (!name || name.length > 60) continue;
        // "capital of X" towns are logistics, not honeymoon sights
        if (/^(the )?(regional |provincial )?capital of [^,.]+\.?$/i.test(description.trim())) continue;
        const lat = /\blat\s*=\s*(-?[\d.]+)/.exec(raw), lon = /\blong\s*=\s*(-?[\d.]+)/.exec(raw);
        (title === "cities" || title === "towns" ? towns : out).push({ kind: "see", name, description: description.charAt(0).toUpperCase() + description.slice(1), lat: lat ? Number(lat[1]) : undefined, lon: lon ? Number(lon[1]) : undefined, page });
      }
    } else if (title === "do") {
      for (const line of lines) {
        const text = plain(line.replace(/^\*\s*/, ""));
        if (text.length < 20) continue;
        const cut = text.search(/[.:;]\s/);
        const name = (cut > 0 && cut < 90 ? text.slice(0, cut) : text.split(/,\s/)[0]).slice(0, 90);
        const description = cut > 0 && cut < 90 ? text.slice(cut + 1).trim() : "";
        out.push({ kind: "do", name, description, page });
      }
    }
  }
  // activities first, then the "other destinations" (the real sights), then towns
  return [...out.filter((l) => l.kind === "do").slice(0, 8), ...out.filter((l) => l.kind === "see"), ...towns].slice(0, 22);
}
