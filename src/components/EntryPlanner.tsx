"use client";

import Link from "next/link";
import { useState } from "react";
import type { Destination } from "@/data/types";
import { DOCS, ENTRY, ENTRY_CHECKED, SCHENGEN_ENTRY, STEPS, type EntryInfo } from "@/data/entry";
import { EU, SCHENGEN, countryName, flag } from "@/lib/countries";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { advisoryFor, fmtDate, LIVE } from "@/lib/live";
import { Icon } from "./Icon";
import { Avatar, Checkbox, Skeleton, cx } from "./ui";
import { VisaBadge, useCoupleVisa, type VisaLevel } from "./Visa";
import { SourceLine } from "./Trust";

const EFFORT: Record<VisaLevel, number> = { easy: 1, online: 2, arrival: 2, hard: 4, unknown: 3 };
const EFFORT_LABEL: { en: string; fr: string }[] = [
  { en: "Nothing to do", fr: "Rien à faire" },
  { en: "Nothing to do", fr: "Rien à faire" },
  { en: "A form online", fr: "Un formulaire en ligne" },
  { en: "Check carefully", fr: "À vérifier de près" },
  { en: "Real paperwork", fr: "Un vrai dossier" },
  { en: "Start very early", fr: "À démarrer très tôt" },
];

export function entryInfo(cc: string): EntryInfo {
  return ENTRY[cc] ?? (SCHENGEN.has(cc) ? SCHENGEN_ENTRY : { notes: [] });
}

function addWeeks(iso: string, weeks: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() - weeks * 7);
  return d;
}

/**
 * Everything about getting in: per person verdict, effort, a dated plan that
 * counts back from the trip, a shared documents checklist and official links.
 */
export function EntryPlanner({ d }: { d: Destination }) {
  const { tr, L, lang } = useT();
  const { s, update, me } = useStore();
  const visa = useCoupleVisa([d]);
  const v = visa.get(d);
  const info = entryInfo(d.countryCode);
  const adv = advisoryFor(d.countryCode);
  const start = s.trip.start;
  const [who, setWho] = useState(0);

  if (!v) {
    return visa.loading ? (
      <Skeleton className="h-64 rounded-[var(--radius-lg)]" />
    ) : (
      <div className="card p-6 text-[15.5px] text-ink-2">
        {tr("Add both nationalities in the traveller profiles to see your entry plan.", "Ajoutez vos deux nationalités dans les profils pour voir votre plan d'entrée.")}{" "}
        <Link href="/account#travellers" className="font-medium text-sage-700 underline">{tr("Profiles", "Profils")}</Link>
      </div>
    );
  }

  const effort = Math.min(5, Math.max(...v.people.map((p) => EFFORT[p.result.level])) + (v.people.some((p) => p.result.level === "hard") && !info.portal ? 1 : 0));
  const person = v.people[Math.min(who, v.people.length - 1)];
  const kind = (person.result.level === "unknown" ? "hard" : person.result.level) as keyof typeof STEPS;
  const steps = STEPS[kind];
  const lead = Math.max(...v.people.map((p) => STEPS[(p.result.level === "unknown" ? "hard" : p.result.level) as keyof typeof STEPS][0].weeks));
  const startBy = start ? addWeeks(start, lead) : null;
  const nonEU = !person.traveller.nationalities.some((n) => EU.has(n));
  const docs = DOCS.filter((x) => x.who === "all" || (x.who === "nonEU" && nonEU) || (x.who === "visa" && person.result.level === "hard"));
  const key = (k: string) => `doc:${d.id}:${person.traveller.id}:${k}`;
  const done = docs.filter((x) => s.tasks[key(x.key)]?.done).length;
  const toggle = (k: string, on: boolean) =>
    update((p) => ({ ...p, tasks: { ...p.tasks, [key(k)]: { done: on, by: me?.id ?? "", at: new Date().toISOString() } } }));

  return (
    <div className="space-y-5">
      {/* Effort meter and the one date that matters */}
      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="bg-grain-sage rounded-[var(--radius-lg)] p-6 text-white">
          <p className="text-[14.5px] font-semibold opacity-80">{tr("How much paperwork for you two", "Combien de paperasse pour vous deux")}</p>
          <div className="mt-3 flex items-end gap-1.5" aria-label={`${effort}/5`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={cx("w-7 rounded-[4px] transition-all duration-500", n <= effort ? "bg-white" : "bg-white/25")} style={{ height: 10 + n * 8, transitionDelay: `${n * 60}ms` }} />
            ))}
            <span className="display ml-3 text-[28px] leading-none">{EFFORT_LABEL[effort][lang]}</span>
          </div>
          <p className="mt-4 text-[15.5px] opacity-90">
            {v.people.map((p) => `${p.traveller.name}: ${p.result.text[lang]}`).join(" · ")}
          </p>
        </div>
        <div className="card flex flex-col justify-center p-6">
          <p className="text-[14.5px] font-semibold text-ink-3">{tr("Start the paperwork by", "Lancez les démarches avant le")}</p>
          <p className="display num mt-1 text-[34px] leading-tight">
            {startBy ? startBy.toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : tr("Set your dates", "Fixez vos dates")}
          </p>
          <p className="mt-1 text-[14.5px] text-ink-3">
            {start
              ? tr(`${lead} weeks before departure on ${fmtDate(start, "en")}`, `${lead} semaines avant le départ du ${fmtDate(start, "fr")}`)
              : tr("Counted back from your departure date", "Calculé à rebours depuis la date de départ")}
          </p>
        </div>
      </div>

      {/* Person switcher */}
      <div className="flex flex-wrap gap-2" role="tablist">
        {v.people.map((p, i) => (
          <button
            key={p.traveller.id}
            role="tab"
            aria-selected={i === who}
            onClick={() => setWho(i)}
            className={cx("flex items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 transition-colors", i === who ? "bg-ink text-ivory" : "bg-white shadow-[var(--shadow-1)] hover:bg-sand/60")}
          >
            <Avatar name={p.traveller.name} tone={i ? "clay" : "sage"} size={30} />
            <span className="text-[15.5px] font-semibold">{p.traveller.name}</span>
            <span className="text-[14.5px] opacity-75">{flag(p.passport)} {countryName(p.passport, lang)}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        {/* Dated steps */}
        <div className="card p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">{tr("Step by step", "Étape par étape")}</p>
            <VisaBadge level={person.result.level} lang={lang} />
          </div>
          {person.options.length > 1 && (
            <p className="mt-2 text-[14px] text-ink-3">
              {tr("Best passport for this trip. Other: ", "Meilleur passeport pour ce voyage. Autre : ")}
              {person.options.slice(1).map((o) => `${countryName(o.passport, lang)} (${o.result.text[lang]})`).join(", ")}
            </p>
          )}
          <ol className="relative mt-5 space-y-5 border-l-2 border-sand pl-6">
            {steps.map((st, i) => {
              const date = start ? addWeeks(start, st.weeks) : null;
              const late = date && date < new Date();
              return (
                <li key={i} className="relative">
                  <span className={cx("absolute top-0.5 -left-[33px] grid h-4 w-4 place-items-center rounded-full ring-4 ring-white", i === 0 ? "bg-clay-500" : "bg-sage-500")} />
                  <p className="num text-[13.5px] font-semibold tracking-wide text-ink-3 uppercase">
                    {st.weeks === 0 ? tr("Just before you fly", "Juste avant le vol") : date ? date.toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" }) : tr(`${st.weeks} weeks before`, `${st.weeks} semaines avant`)}
                    {late && <span className="ml-2 text-clay-600 normal-case">{tr("· do it now", "· à faire maintenant")}</span>}
                  </p>
                  <p className="mt-0.5 text-[16px]">{L(st.title)}</p>
                </li>
              );
            })}
          </ol>
          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-4 text-[14.5px]">
            <div><dt className="text-ink-3">{tr("Cost", "Coût")}</dt><dd className="font-semibold">{person.result.level === "easy" ? tr("Free", "Gratuit") : info.fee ? L(info.fee) : tr("See official site", "Voir le site officiel")}</dd></div>
            <div><dt className="text-ink-3">{tr("Processing", "Délai")}</dt><dd className="font-semibold">{person.result.level === "easy" ? "–" : info.time ? L(info.time) : tr("Varies", "Variable")}</dd></div>
            <div><dt className="text-ink-3">{tr("Passport valid", "Passeport valide")}</dt><dd className="font-semibold">{info.passportMonths ? tr(`${info.passportMonths} months after return`, `${info.passportMonths} mois après le retour`) : tr("For the whole stay", "Pour tout le séjour")}</dd></div>
            <div><dt className="text-ink-3">{tr("Passport expires", "Expiration")}</dt><dd className="font-semibold">{person.traveller.passportExpiry || <Link href="/account#travellers" className="text-sage-700 underline">{tr("Add it", "À ajouter")}</Link>}</dd></div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {info.portal && person.result.level !== "easy" && (
              <a href={info.portal.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm"><Icon name="shield" size={17} /> {info.portal.label}</a>
            )}
            {info.arrival && (
              <a href={info.arrival.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">{info.arrival.label}</a>
            )}
          </div>
          {info.arrival && <p className="mt-2 text-[14px] text-ink-3">{info.arrival.label}: {L(info.arrival.when)}</p>}
        </div>

        {/* Shared documents checklist */}
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <p className="font-semibold">{tr(`${person.traveller.name}'s documents`, `Documents de ${person.traveller.name}`)}</p>
            <span className="num text-[14.5px] font-semibold text-sage-700">{done}/{docs.length}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand">
            <div className="h-full rounded-full bg-sage-500 transition-[width] duration-500" style={{ width: `${(done / docs.length) * 100}%` }} />
          </div>
          <div className="mt-4 space-y-1">
            {docs.map((x) => (
              <Checkbox key={x.key} checked={!!s.tasks[key(x.key)]?.done} onChange={(on) => toggle(x.key, on)} strike>
                {L(x.label)}
              </Checkbox>
            ))}
          </div>
          <p className="mt-4 text-[13.5px] text-ink-3">{tr("Ticks are shared between you two. Never write passport numbers here.", "Les coches sont partagées entre vous deux. N'écrivez jamais de numéro de passeport ici.")}</p>
        </div>
      </div>

      {/* What the officials say */}
      {info.notes.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {info.notes.map((n, i) => (
            <div key={i} className={cx("flex gap-3 rounded-[var(--radius-md)] p-4 text-[15.5px]", i % 2 ? "bg-white shadow-[var(--shadow-1)]" : "bg-ochre-50 text-[#5d4310]")}>
              <Icon name={i % 2 ? "info" : "alert"} size={17} className="mt-0.5 shrink-0" />
              <p>{L(n)}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {adv && (
          <>
            <a href={adv.entry} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><Icon name="shield" size={17} /> {tr("Entry rules · France Diplomatie", "Entrée et séjour · France Diplomatie")}</a>
            <a href={adv.security} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">{tr("Safety map", "Carte sécuritaire")}</a>
            <a href={adv.alerts} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">{tr("Latest alerts", "Dernières alertes")}</a>
          </>
        )}
        <a href="https://www.pasteur.fr/fr/centre-medical/preparer-son-voyage" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">{tr("Vaccines · Institut Pasteur", "Vaccins · Institut Pasteur")}</a>
        <a href="https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/ariane/" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">{tr("Register on Ariane", "S'inscrire sur Ariane")}</a>
      </div>
      <SourceLine
        ids={adv ? ["passport", "diplomatie"] : ["passport"]}
        note={tr(
          `procedures hand-checked ${fmtDate(ENTRY_CHECKED, "en")}${LIVE.visaDate ? `, visa dataset ${fmtDate(LIVE.visaDate, "en")}` : ""}; confirm on the official site before booking`,
          `démarches vérifiées le ${fmtDate(ENTRY_CHECKED, "fr")}${LIVE.visaDate ? `, jeu de données ${fmtDate(LIVE.visaDate, "fr")}` : ""} ; confirmez sur le site officiel avant de réserver`,
        )}
      />
    </div>
  );
}
