"use client";

import type { Destination } from "@/data/types";
import type { Profile } from "@/lib/store";

export const PASSPORT_CODES =
  "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(" ");

export const SCHENGEN = new Set("AT BE BG CH CZ DE DK EE ES FI FR GR HR HU IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK".split(" "));
export const EU = new Set("AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split(" "));

const names = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
export const countryName = (code: string) => {
  try {
    return names?.of(code) ?? code;
  } catch {
    return code;
  }
};

export interface VisaData {
  requirements: Record<string, Record<string, string>>;
}

export type VisaLevel = "easy" | "online" | "arrival" | "hard" | "unknown";

export function interpret(raw: string | undefined, passport: string, dest: Destination, titre: Profile["titre"]) {
  const titreValid = titre.has && (!titre.expiry || titre.expiry > new Date().toISOString().slice(0, 10));
  if (dest.countryCode === "PF") {
    if (EU.has(passport)) return { level: "easy" as VisaLevel, text: "French territory: an EU ID card or passport is enough." };
    return { level: "unknown" as VisaLevel, text: "French Polynesia has its own entry rules, outside Schengen. Check with the French consulate before booking." };
  }
  if (!raw) return { level: "unknown" as VisaLevel, text: "No data for this pair. Check the official site." };
  if (raw === "-1") return { level: "easy" as VisaLevel, text: "Your own country. Welcome home!" };
  const days = Number(raw);
  if (Number.isFinite(days) && days > 0) return { level: "easy" as VisaLevel, text: `Visa-free for up to ${days} days.` };
  if (raw === "visa free") return { level: "easy" as VisaLevel, text: "Visa-free." };
  if (raw === "eta") return { level: "online" as VisaLevel, text: "Visa-free, but an online travel authorisation (ETA) is needed before you fly." };
  if (raw === "e-visa") return { level: "online" as VisaLevel, text: "E-visa: apply online before the trip." };
  if (raw === "visa on arrival") return { level: "arrival" as VisaLevel, text: "Visa on arrival at the airport." };
  if (raw === "visa required") {
    if (SCHENGEN.has(dest.countryCode) && titreValid)
      return { level: "easy" as VisaLevel, text: "No visa needed with a valid French titre de séjour (up to 90 days in any 180 within Schengen)." };
    if (titreValid)
      return { level: "hard" as VisaLevel, text: "Visa required. Some countries waive it for holders of a Schengen residence permit like a titre de séjour: worth checking the official site." };
    return { level: "hard" as VisaLevel, text: "Visa required from the embassy or consulate. Start early." };
  }
  return { level: "unknown" as VisaLevel, text: raw };
}

const STYLE: Record<VisaLevel, string> = {
  easy: "bg-sage-100 text-sage-800",
  online: "bg-sage-50 text-sage-800 ring-1 ring-sage-200",
  arrival: "bg-terra-50 text-terra-700",
  hard: "bg-terra-100 text-terra-700",
  unknown: "bg-white text-muted ring-1 ring-sage-100",
};
const SHORT: Record<VisaLevel, string> = { easy: "Easy", online: "Apply online", arrival: "On arrival", hard: "Visa needed", unknown: "Check" };

export function VisaBadge({ level }: { level: VisaLevel }) {
  return <span className={`badge ${STYLE[level]}`}>{SHORT[level]}</span>;
}

export function VisaCell({ passport, dest, data, titre }: { passport: string; dest: Destination; data: VisaData | null; titre: Profile["titre"] }) {
  const r = interpret(data?.requirements[passport]?.[dest.countryCode], passport, dest, titre);
  return (
    <div className="mb-2 flex items-start gap-2 text-sm last:mb-0">
      <VisaBadge level={r.level} />
      <span><span className="text-muted">{countryName(passport)} passport:</span> {r.text}</span>
    </div>
  );
}
