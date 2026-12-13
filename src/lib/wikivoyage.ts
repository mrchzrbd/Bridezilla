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
  /** the guide page it came from */
  page: string;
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
