export type SectionId = "build" | "trips" | "ideas" | "overview" | "places" | "map" | "when" | "budget" | "entry" | "collections" | "compare" | "inspiration";
export const IDS: SectionId[] = ["overview", "build", "trips", "ideas", "places", "map", "when", "budget", "entry", "collections", "compare", "inspiration"];

/** Link to a section, keeping the month they picked. */
export function sectionHref(id: SectionId, month?: number | null, extra?: Record<string, string>) {
  const p = new URLSearchParams();
  if (id !== "overview") p.set("s", id);
  if (month) p.set("m", String(month));
  for (const [k, v] of Object.entries(extra ?? {})) p.set(k, v);
  const q = p.toString();
  return q ? `/discover?${q}` : "/discover";
}

