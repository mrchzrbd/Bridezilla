"use client";

import { useState } from "react";
import type { Traveller } from "@/lib/model";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { countryName, flag, sortedCountries, EU } from "@/lib/countries";
import { Icon } from "./Icon";
import { Field, Segmented, Toggle, cx } from "./ui";

export const AIRPORTS = [
  { code: "CDG", name: "Paris Charles de Gaulle" },
  { code: "ORY", name: "Paris Orly" },
  { code: "BVA", name: "Paris Beauvais" },
  { code: "LYS", name: "Lyon" },
  { code: "NCE", name: "Nice" },
  { code: "MRS", name: "Marseille" },
  { code: "BOD", name: "Bordeaux" },
  { code: "TLS", name: "Toulouse" },
  { code: "NTE", name: "Nantes" },
  { code: "GVA", name: "Genève" },
  { code: "BRU", name: "Bruxelles" },
];

const TITRE_KINDS = [
  { v: "temp", en: "Temporary residence card (1 year)", fr: "Carte de séjour temporaire (1 an)" },
  { v: "multi", en: "Multi-year residence card", fr: "Carte de séjour pluriannuelle" },
  { v: "resident", en: "Resident card (10 years)", fr: "Carte de résident (10 ans)" },
  { v: "family", en: "EU family member card", fr: "Carte « membre de famille d'un citoyen de l'UE »" },
  { v: "receipt", en: "Receipt (récépissé) while renewing", fr: "Récépissé de renouvellement" },
];

/** One traveller's pack: departure, documents and preferences. */
export function TravellerForm({ t, onChange, compact, tripEnd }: { t: Traveller; onChange: (t: Traveller) => void; compact?: boolean; tripEnd?: string | null }) {
  const { tr, lang } = useT();
  const set = <K extends keyof Traveller>(k: K, v: Traveller[K]) => onChange({ ...t, [k]: v });
  const countries = sortedCountries(lang);
  const hasEU = t.nationalities.some((n) => EU.has(n));

  const passportWarn =
    t.passportExpiry && tripEnd && monthsBetween(tripEnd, t.passportExpiry) < 6
      ? tr("Many countries require 6 months of validity after you return. Renew before booking.", "Beaucoup de pays exigent 6 mois de validité après le retour. À renouveler avant de réserver.")
      : null;
  const titreWarn =
    t.titre.has && t.titre.expiry && tripEnd && t.titre.expiry < tripEnd.slice(0, 7)
      ? tr("This card expires before the trip ends. Plan the renewal (and the récépissé rules for travel) now.", "Ce titre expire avant la fin du voyage. Prévoyez le renouvellement (et les règles du récépissé pour voyager) dès maintenant.")
      : null;

  return (
    <div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Field label={tr("First name", "Prénom")}>
          <input className="field" value={t.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label={tr("Nickname", "Surnom")} hint={tr("Shown around the app. Optional.", "Affiché dans l'appli. Facultatif.")}>
          <input className="field" value={t.nickname[lang]} onChange={(e) => set("nickname", { ...t.nickname, [lang]: e.target.value })} />
        </Field>
      </div>

      <p className="eyebrow mt-2 mb-3 flex items-center gap-2">
        <Icon name="plane" size={16} /> {tr("Leaving from", "Départ")}
      </p>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Field label={tr("Home town", "Ville de départ")}>
          <input className="field" value={t.homeCity} onChange={(e) => set("homeCity", e.target.value)} />
        </Field>
        <Field label={tr("Preferred airport", "Aéroport préféré")}>
          <select className="field" value={t.airport} onChange={(e) => set("airport", e.target.value)}>
            {AIRPORTS.map((a) => (
              <option key={a.code} value={a.code}>
                {a.name} ({a.code})
              </option>
            ))}
          </select>
        </Field>
      </div>

      <p className="eyebrow mt-2 mb-3 flex items-center gap-2">
        <Icon name="passport" size={16} /> {tr("Travel documents", "Documents de voyage")}
      </p>
      <Field
        label={tr("Nationality (passports held)", "Nationalité (passeports détenus)")}
        hint={tr("Used only to check entry rules. The app never asks for passport numbers.", "Sert uniquement à vérifier les règles d'entrée. L'appli ne demande jamais de numéro de passeport.")}
      >
        <div className="flex flex-wrap items-center gap-2">
          {t.nationalities.map((c) => (
            <span key={c} className="chip" data-on="true">
              <span aria-hidden>{flag(c)}</span> {countryName(c, lang)}
              <button aria-label={tr("Remove", "Retirer")} className="-mr-1 ml-0.5 grid h-5 w-5 place-items-center rounded-full hover:bg-white/20" onClick={() => set("nationalities", t.nationalities.filter((x) => x !== c))}>
                <Icon name="close" size={14} />
              </button>
            </span>
          ))}
          <select
            className="field h-8 w-auto rounded-full py-0 text-[14.5px]"
            value=""
            onChange={(e) => e.target.value && set("nationalities", [...new Set([...t.nationalities, e.target.value])])}
            aria-label={tr("Add a nationality", "Ajouter une nationalité")}
          >
            <option value="">{t.nationalities.length ? tr("+ Add another", "+ En ajouter") : tr("Choose a country…", "Choisir un pays…")}</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </Field>
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Field label={tr("Passport expiry (month)", "Expiration du passeport (mois)")} error={passportWarn}>
          <input type="month" className="field" value={t.passportExpiry} onChange={(e) => set("passportExpiry", e.target.value)} />
        </Field>
      </div>
      {!hasEU && (
        <div className="mb-4 rounded-[var(--radius-md)] bg-linen p-4">
          <Toggle
            checked={t.titre.has}
            onChange={(v) => set("titre", { ...t.titre, has: v })}
            label={tr("Holds a French titre de séjour", "Titulaire d'un titre de séjour français")}
            hint={tr("It changes the rules for Schengen and some other countries.", "Cela change les règles pour l'espace Schengen et quelques autres pays.")}
          />
          {t.titre.has && (
            <div className="mt-3 grid gap-x-4 sm:grid-cols-2">
              <Field label={tr("Type of card", "Type de titre")}>
                <select className="field" value={t.titre.kind} onChange={(e) => set("titre", { ...t.titre, kind: e.target.value })}>
                  <option value="">{tr("Choose…", "Choisir…")}</option>
                  {TITRE_KINDS.map((k) => (
                    <option key={k.v} value={k.v}>
                      {lang === "fr" ? k.fr : k.en}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={tr("Valid until (month)", "Valable jusqu'à (mois)")} error={titreWarn}>
                <input type="month" className="field" value={t.titre.expiry} onChange={(e) => set("titre", { ...t.titre, expiry: e.target.value })} />
              </Field>
            </div>
          )}
        </div>
      )}

      {!compact && (
        <>
          <p className="eyebrow mt-2 mb-3 flex items-center gap-2">
            <Icon name="heart" size={16} /> {tr("Preferences", "Préférences")}
          </p>
          <Field label={tr("Long flights", "Les longs vols")}>
            <Segmented
              label={tr("Long flights", "Les longs vols")}
              value={t.longFlights}
              onChange={(v) => set("longFlights", v)}
              options={[
                { value: "fine", label: tr("No problem", "Aucun souci") },
                { value: "prefer-short", label: tr("Rather short", "Plutôt courts") },
                { value: "avoid", label: tr("Please no", "Pitié non") },
              ]}
            />
          </Field>
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Field label={tr("Diet and allergies", "Régime et allergies")}>
              <input className="field" value={t.diet} onChange={(e) => set("diet", e.target.value)} placeholder={tr("e.g. no seafood", "ex. pas de fruits de mer")} />
            </Field>
            <Field label={tr("Vaccinations and health notes", "Vaccins et santé")}>
              <input className="field" value={t.vaccinations} onChange={(e) => set("vaccinations", e.target.value)} placeholder={tr("e.g. yellow fever done 2019", "ex. fièvre jaune faite en 2019")} />
            </Field>
          </div>
          <TagInput label={tr("Must-haves", "Indispensables")} values={t.must} onChange={(v) => set("must", v)} placeholder={tr("Pool, sunsets, good coffee…", "Piscine, couchers de soleil, bon café…")} />
          <TagInput label={tr("Never again", "Jamais")} values={t.never} onChange={(v) => set("never", v)} placeholder={tr("Crowds, long drives…", "La foule, les longs trajets…")} />
        </>
      )}
    </div>
  );
}

function TagInput({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setDraft("");
  };
  return (
    <Field label={label}>
      <div className={cx("field flex h-auto min-h-11 flex-wrap items-center gap-1.5 py-1.5")}>
        {values.map((v) => (
          <span key={v} className="badge badge-sage h-7 pr-1 text-[14px]">
            {v}
            <button className="grid h-5 w-5 place-items-center rounded-full hover:bg-sage-200" onClick={() => onChange(values.filter((x) => x !== v))} aria-label="Remove">
              <Icon name="close" size={13} />
            </button>
          </span>
        ))}
        <input
          className="min-w-[140px] flex-1 bg-transparent outline-none"
          value={draft}
          placeholder={values.length ? "" : placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            } else if (e.key === "Backspace" && !draft && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={add}
        />
      </div>
    </Field>
  );
}

function monthsBetween(fromIso: string, toYm: string) {
  const a = new Date(fromIso.slice(0, 7) + "-01");
  const b = new Date(toYm + "-01");
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

/** Last night of the trip, if a start date is set. */
export function useTripEnd() {
  const { s } = useStore();
  if (!s.trip.start) return null;
  const d = new Date(s.trip.start + "T12:00:00");
  d.setDate(d.getDate() + s.trip.nights);
  return d.toISOString().slice(0, 10);
}
