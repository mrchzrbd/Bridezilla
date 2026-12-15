/**
 * Everyday facts by country, written by hand from the standard references
 * (IEC World Plugs, national road rules, CDC/WHO water advice, national emergency numbers).
 * Checked 15 December 2026. Overseas French territories follow France except where noted.
 */
export interface Knowhow {
  plugs: string; // IEC letters
  volts: number;
  left?: boolean; // drives on the left
  water: "yes" | "mostly" | "no"; // tap water safe to drink
  tip: "none" | "round" | "10" | "15" | "20"; // usual restaurant tip
  sos?: string; // main emergency number
}

const EU: Knowhow = { plugs: "F", volts: 230, water: "yes", tip: "round", sos: "112" };
const K: Record<string, Knowhow> = {
  FR: { ...EU, plugs: "E", tip: "round" }, GP: { ...EU, plugs: "E", water: "mostly" }, MQ: { ...EU, plugs: "E", water: "mostly" }, RE: { ...EU, plugs: "E", water: "mostly", sos: "112" },
  AT: EU, ES: EU, FI: EU, SE: EU, NO: EU, IS: EU, HR: EU, SI: EU, HU: { ...EU, tip: "10" }, ME: { ...EU, water: "mostly" },
  GR: { ...EU, water: "mostly", tip: "10" }, IT: { ...EU, plugs: "F, L" }, PT: EU, CH: { ...EU, plugs: "J" }, FO: { ...EU, plugs: "F, K" },
  AL: { ...EU, plugs: "F, C", water: "no", tip: "10" }, TR: { ...EU, water: "no", tip: "10" },
  IE: { plugs: "G", volts: 230, left: true, water: "yes", tip: "10", sos: "112" },
  GB: { plugs: "G", volts: 230, left: true, water: "yes", tip: "10", sos: "999" },
  MT: { plugs: "G", volts: 230, left: true, water: "mostly", tip: "10", sos: "112" },
  US: { plugs: "A, B", volts: 120, water: "yes", tip: "20", sos: "911" },
  CA: { plugs: "A, B", volts: 120, water: "yes", tip: "15", sos: "911" },
  MX: { plugs: "A, B", volts: 127, water: "no", tip: "15", sos: "911" },
  CR: { plugs: "A, B", volts: 120, water: "mostly", tip: "10", sos: "911" },
  CO: { plugs: "A, B", volts: 110, water: "mostly", tip: "10", sos: "123" },
  EC: { plugs: "A, B", volts: 120, water: "no", tip: "10", sos: "911" },
  PE: { plugs: "A, C", volts: 220, water: "no", tip: "10", sos: "105" },
  CL: { plugs: "C, L", volts: 220, water: "mostly", tip: "10", sos: "133" },
  LC: { plugs: "G", volts: 240, left: true, water: "mostly", tip: "10", sos: "911" },
  JP: { plugs: "A, B", volts: 100, left: true, water: "yes", tip: "none", sos: "119" },
  KR: { plugs: "C, F", volts: 220, water: "yes", tip: "none", sos: "119" },
  TW: { plugs: "A, B", volts: 110, water: "no", tip: "none", sos: "119" },
  TH: { plugs: "A, B, C, O", volts: 230, left: true, water: "no", tip: "round", sos: "1155" },
  VN: { plugs: "A, C", volts: 220, water: "no", tip: "round", sos: "115" },
  KH: { plugs: "A, C, G", volts: 230, water: "no", tip: "round", sos: "119" },
  ID: { plugs: "C, F", volts: 230, left: true, water: "no", tip: "round", sos: "112" },
  MY: { plugs: "G", volts: 240, left: true, water: "mostly", tip: "round", sos: "999" },
  PH: { plugs: "A, B, C", volts: 220, water: "no", tip: "10", sos: "911" },
  IN: { plugs: "C, D, M", volts: 230, left: true, water: "no", tip: "10", sos: "112" },
  LK: { plugs: "D, G, M", volts: 230, left: true, water: "no", tip: "10", sos: "119" },
  MV: { plugs: "D, G", volts: 230, left: true, water: "no", tip: "10", sos: "119" },
  AU: { plugs: "I", volts: 230, left: true, water: "yes", tip: "none", sos: "000" },
  NZ: { plugs: "I", volts: 230, left: true, water: "yes", tip: "none", sos: "111" },
  FJ: { plugs: "I", volts: 240, left: true, water: "mostly", tip: "none", sos: "911" },
  PF: { plugs: "A, B, E", volts: 220, water: "mostly", tip: "none", sos: "112" },
  MA: { plugs: "C, E", volts: 220, water: "no", tip: "10", sos: "190" },
  EG: { plugs: "C, F", volts: 220, water: "no", tip: "10", sos: "123" },
  JO: { plugs: "C, D, F, G, J", volts: 230, water: "no", tip: "10", sos: "911" },
  OM: { plugs: "G", volts: 240, water: "mostly", tip: "10", sos: "9999" },
  KE: { plugs: "G", volts: 240, left: true, water: "no", tip: "10", sos: "999" },
  TZ: { plugs: "D, G", volts: 230, left: true, water: "no", tip: "10", sos: "112" },
  ZA: { plugs: "C, M, N", volts: 230, left: true, water: "mostly", tip: "10", sos: "10111" },
  BW: { plugs: "D, G, M", volts: 230, left: true, water: "mostly", tip: "10", sos: "999" },
  NA: { plugs: "D, M", volts: 220, left: true, water: "mostly", tip: "10", sos: "10111" },
  MU: { plugs: "C, G", volts: 230, left: true, water: "no", tip: "round", sos: "112" },
  SC: { plugs: "G", volts: 240, left: true, water: "mostly", tip: "round", sos: "999" },
  MG: { plugs: "C, E", volts: 220, water: "no", tip: "round", sos: "117" },
};

export const knowhow = (cc: string): Knowhow | null => K[cc] ?? null;
/** French plugs are types C and E: these letters work without an adapter. */
export const FRENCH_OK = new Set(["C", "E", "F"]);
