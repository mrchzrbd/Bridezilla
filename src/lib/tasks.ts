"use client";

import { BY_ID } from "@/data/destinations";
import type { Destination } from "@/data/types";
import { useStore } from "@/lib/store";
import { EU } from "@/lib/countries";
import type { Localized } from "@/lib/model";
import { VISA_SHORT, useCoupleVisa } from "@/components/Visa";

export interface Task { id: string; text: Localized; due?: string; why?: Localized; auto?: boolean | null; link?: string }

export function addDays(iso: string, n: number) {
  return new Date(new Date(iso + "T12:00:00").getTime() + n * 86400000).toISOString().slice(0, 10);
}

/** Documents and to-dos generated from passports, destination and dates. Shared by Home and Our trip. */
export function useTripTasks() {
  const { s } = useStore();
  const chosen: Destination[] = s.choice.destIds.map((id) => BY_ID[id]).filter(Boolean);
  const visa = useCoupleVisa(chosen);
  const start = s.trip.start;
  const end = start ? addDays(start, s.trip.nights) : null;

  const tasks: Task[] = [];
  for (const t of s.travellers) {
    const ok = t.passportExpiry && end ? t.passportExpiry >= addDays(end, 183).slice(0, 7) : null;
    tasks.push({ id: `passport-${t.id}`, text: { en: `${t.name}: passport valid 6 months after return`, fr: `${t.name} : passeport valide 6 mois après le retour` }, due: start ? addDays(start, -150) : undefined, auto: t.passportExpiry ? ok : null, link: "/account#travellers" });
    if (t.titre.has) tasks.push({ id: `titre-${t.id}`, text: { en: `${t.name}: titre de séjour valid for the whole trip`, fr: `${t.name} : titre de séjour valide pendant tout le voyage` }, due: start ? addDays(start, -120) : undefined, auto: t.titre.expiry && end ? t.titre.expiry >= end.slice(0, 7) : null });
  }
  for (const d of chosen) {
    const v = visa.get(d);
    if (!v) continue;
    for (const p of v.people) {
      if (p.result.level === "easy") continue;
      const lead = p.result.level === "hard" ? -90 : p.result.level === "online" ? -30 : -14;
      tasks.push({ id: `visa-${d.id}-${p.traveller.id}`, text: { en: `${p.traveller.name}: ${VISA_SHORT[p.result.level].en.toLowerCase()} for ${d.name}`, fr: `${p.traveller.name} : ${VISA_SHORT[p.result.level].fr.toLowerCase()} pour ${d.name}` }, why: p.result.text, due: start ? addDays(start, lead) : undefined, link: "/guides/entry-rules" });
    }
  }
  if (visa.missingNationality.length) tasks.push({ id: "nationality", text: { en: "Add both nationalities so visas can be checked", fr: "Ajouter les deux nationalités pour vérifier les visas" }, auto: false, link: "/account#travellers" });
  tasks.push({ id: "names", text: { en: "Book every ticket in the exact passport names", fr: "Réserver chaque billet au nom exact du passeport" }, link: "/guides/names-and-tickets" });
  tasks.push({ id: "insurance", text: { en: "Travel insurance (or check the bank card cover)", fr: "Assurance voyage (ou vérifier celle de la carte bancaire)" }, due: start ? addDays(start, -180) : undefined, auto: s.items.some((i) => i.kind === "insurance" && ["booked", "confirmed"].includes(i.status)) || null, link: "/guides/insurance-health" });
  if (chosen.some((d) => EU.has(d.countryCode))) tasks.push({ id: "ceam", text: { en: "Order the European Health Insurance Card (CEAM)", fr: "Commander la carte européenne d'assurance maladie (CEAM)" }, due: start ? addDays(start, -21) : undefined, link: "/guides/insurance-health" });
  if (chosen.some((d) => Math.abs(d.lat) < 23.5)) tasks.push({ id: "vaccines", text: { en: "Travel health appointment (vaccines, malaria advice)", fr: "Rendez-vous santé voyage (vaccins, paludisme)" }, due: start ? addDays(start, -50) : undefined });
  tasks.push({ id: "tell-hotels", text: { en: "Tell every hotel it's our honeymoon", fr: "Prévenir chaque hôtel que c'est notre lune de miel" }, due: start ? addDays(start, -30) : undefined });
  if (chosen.some((d) => !EU.has(d.countryCode))) tasks.push({ id: "esim", text: { en: "Set up a travel eSIM", fr: "Installer une eSIM de voyage" }, due: start ? addDays(start, -7) : undefined, link: "/guides/money-phone" });
  tasks.push({ id: "offline", text: { en: "Download offline maps and every booking", fr: "Télécharger cartes hors ligne et réservations" }, due: start ? addDays(start, -3) : undefined });

  const isDone = (t: Task) => (t.auto === true ? true : !!s.tasks[t.id]?.done);
  const sorted = [...tasks].sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (a.due ?? "9").localeCompare(b.due ?? "9"));
  return { tasks: sorted, isDone, done: tasks.filter(isDone).length };
}
