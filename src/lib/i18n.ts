"use client";

import { useCallback } from "react";
import type { Lang, Localized } from "./model";
import { useStore } from "./store";

/**
 * Copy lives next to the component that uses it: tr("English", "Français").
 * Keeps both languages reviewed together and nothing falls out of sync.
 */
export function useT() {
  const { lang } = useStore();
  const tr = useCallback((en: string, fr: string) => (lang === "fr" ? fr : en), [lang]);
  const L = useCallback((x: Localized | undefined | null) => (x ? (lang === "fr" ? x.fr || x.en : x.en || x.fr) : ""), [lang]);
  return { tr, L, lang };
}

export const MONTHS: Record<Lang, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  fr: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
};
export const MONTHS_LONG: Record<Lang, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
};

export function fmtDate(iso: string | null | undefined, lang: Lang, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  if (!iso) return "";
  const d = new Date(iso.length === 7 ? iso + "-01" : iso.length === 10 ? iso + "T12:00:00" : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", opts).format(d);
}

export function fmtMoney(n: number, lang: Lang, currency = "EUR", max = 0) {
  return new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-IE", { style: "currency", currency, maximumFractionDigits: max }).format(n);
}

export function fmtNum(n: number, lang: Lang, max = 0) {
  return new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-GB", { maximumFractionDigits: max }).format(n);
}

export function relTime(iso: string, lang: Lang) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  if (diff < 60) return rtf.format(0, "second");
  if (diff < 3600) return rtf.format(-Math.round(diff / 60), "minute");
  if (diff < 86400) return rtf.format(-Math.round(diff / 3600), "hour");
  return rtf.format(-Math.round(diff / 86400), "day");
}

export function daysUntil(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 86400000);
}
