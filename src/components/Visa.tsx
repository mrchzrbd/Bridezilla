"use client";

import type { Destination } from "@/data/types";
import type { Lang, Traveller } from "@/lib/model";
import { EU, SCHENGEN, countryName } from "@/lib/countries";
import { useFetch } from "@/lib/useFetch";
import { useStore } from "@/lib/store";
import { cx } from "./ui";
import { ENTRY } from "@/data/entry";

export type VisaLevel = "easy" | "online" | "arrival" | "hard" | "unknown";
const RANK: Record<VisaLevel, number> = { easy: 0, online: 1, arrival: 2, hard: 3, unknown: -1 };
const OVERSEAS_FR = new Set(["RE", "GP", "MQ", "PF", "NC", "YT", "GF"]);

export interface VisaResult {
  level: VisaLevel;
  text: { en: string; fr: string };
}

function titreValid(t: Traveller) {
  return t.titre.has && (!t.titre.expiry || t.titre.expiry >= new Date().toISOString().slice(0, 7));
}

/** One passport, one destination. */
export function interpret(raw: string | undefined, passport: string, dest: Destination, t: Traveller): VisaResult {
  const cc = dest.countryCode;
  // Hand-checked rules that are newer than the dataset
  if (passport === "FR" && ENTRY[cc]?.frOverride) raw = ENTRY[cc].frOverride;
  if (OVERSEAS_FR.has(cc)) {
    if (EU.has(passport)) return { level: "easy", text: { en: "French territory: EU ID card or passport.", fr: "Territoire français : carte d'identité ou passeport UE." } };
    return {
      level: "unknown",
      text: { en: "French overseas territory with its own entry rules (outside Schengen). Check with the prefecture or consulate.", fr: "Territoire d'outre-mer avec ses propres règles (hors Schengen). À vérifier auprès de la préfecture ou du consulat." },
    };
  }
  if (!raw) return { level: "unknown", text: { en: "No data for this passport. Check the official site.", fr: "Pas de données pour ce passeport. Vérifiez le site officiel." } };
  if (raw === "-1") return { level: "easy", text: { en: "Own country.", fr: "Son propre pays." } };
  const days = Number(raw);
  if (Number.isFinite(days) && days > 0) return { level: "easy", text: { en: `No visa, up to ${days} days.`, fr: `Sans visa, jusqu'à ${days} jours.` } };
  if (raw === "visa free") return { level: "easy", text: { en: "No visa needed.", fr: "Pas de visa." } };
  if (raw === "eta") return { level: "online", text: { en: "No visa, but an online travel authorisation before flying.", fr: "Pas de visa, mais une autorisation en ligne avant le vol." } };
  if (raw === "e-visa") return { level: "online", text: { en: "E-visa to apply for online before the trip.", fr: "E-visa à demander en ligne avant le départ." } };
  if (raw === "visa on arrival") return { level: "arrival", text: { en: "Visa on arrival at the airport.", fr: "Visa à l'arrivée à l'aéroport." } };
  if (raw === "visa required") {
    if (SCHENGEN.has(cc) && titreValid(t))
      return { level: "easy", text: { en: "No visa with the valid French titre de séjour (90 days in any 180).", fr: "Pas de visa avec le titre de séjour français valide (90 jours sur 180)." } };
    if (ENTRY[cc]?.residentWaiver && titreValid(t))
      return { level: "easy", text: { en: "Visa waived with the valid French titre de séjour.", fr: "Visa levé grâce au titre de séjour français valide." } };
    if (titreValid(t))
      return { level: "hard", text: { en: "Visa required. Some countries waive it for Schengen residents: check the official site.", fr: "Visa requis. Certains pays l'exemptent pour les résidents Schengen : vérifiez le site officiel." } };
    return { level: "hard", text: { en: "Visa required from the embassy. Start 2 to 3 months ahead.", fr: "Visa requis auprès de l'ambassade. Comptez 2 à 3 mois d'avance." } };
  }
  return { level: "unknown", text: { en: raw, fr: raw } };
}

export interface CoupleVisa {
  level: VisaLevel;
  people: { traveller: Traveller; passport: string; result: VisaResult; options: { passport: string; result: VisaResult }[] }[];
}

/** Live entry rules for the couple, for a set of destinations. */
export function useCoupleVisa(dests: Destination[]) {
  const { s } = useStore();
  const passports = [...new Set(s.travellers.flatMap((t) => t.nationalities))].sort();
  const codes = [...new Set(dests.map((d) => d.countryCode))].sort();
  const { data, loading } = useFetch<{ requirements: Record<string, Record<string, string>> }>(
    passports.length && codes.length ? `/api/visa?passports=${passports.join(",")}&dest=${codes.join(",")}` : null,
  );
  const missing = s.travellers.filter((t) => !t.nationalities.length);
  const get = (d: Destination): CoupleVisa | null => {
    if (missing.length || !data) return null;
    const people = s.travellers.map((t) => {
      // best passport each person holds for this destination
      const options = t.nationalities.map((p) => ({ passport: p, result: interpret(data.requirements[p]?.[d.countryCode], p, d, t) }));
      options.sort((a, b) => (RANK[a.result.level] === -1 ? 9 : RANK[a.result.level]) - (RANK[b.result.level] === -1 ? 9 : RANK[b.result.level]));
      return { traveller: t, ...options[0], options };
    });
    const worst = people.reduce<VisaLevel>((w, p) => (p.result.level === "unknown" ? (w === "easy" ? "unknown" : w) : RANK[p.result.level] > RANK[w] ? p.result.level : w), "easy");
    return { level: worst, people };
  };
  return { get, loading, missingNationality: missing };
}

const STYLE: Record<VisaLevel, string> = {
  easy: "badge-sage",
  online: "badge-plain",
  arrival: "badge-ochre",
  hard: "badge-clay",
  unknown: "badge-plain",
};
export const VISA_SHORT: Record<VisaLevel, { en: string; fr: string }> = {
  easy: { en: "No visa", fr: "Sans visa" },
  online: { en: "Online form", fr: "Formulaire en ligne" },
  arrival: { en: "Visa on arrival", fr: "Visa à l'arrivée" },
  hard: { en: "Visa to plan", fr: "Visa à prévoir" },
  unknown: { en: "Check entry", fr: "Entrée à vérifier" },
};

export function VisaBadge({ level, lang, className }: { level: VisaLevel; lang: Lang; className?: string }) {
  return <span className={cx("badge", STYLE[level], className)}>{VISA_SHORT[level][lang]}</span>;
}

export function VisaDetail({ v, lang }: { v: CoupleVisa; lang: Lang }) {
  return (
    <ul className="space-y-2.5">
      {v.people.map((p) => (
        <li key={p.traveller.id} className="flex items-start gap-3 text-[15.5px]">
          <VisaBadge level={p.result.level} lang={lang} className="mt-0.5" />
          <span>
            <span className="font-semibold">{p.traveller.name}</span>
            <span className="text-ink-3"> · {countryName(p.passport, lang)}</span>
            <br />
            <span className="text-ink-2">{p.result.text[lang]}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
