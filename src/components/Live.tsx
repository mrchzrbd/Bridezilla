"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Destination } from "@/data/types";
import { useFetch } from "@/lib/useFetch";
import { fmtNum, useT } from "@/lib/i18n";
import { dname } from "@/lib/logic";
import { countryName, flag } from "@/lib/countries";
import { Icon, type IconName } from "./Icon";
import { Photo, Skeleton, cx } from "./ui";
import { usePhoto } from "./DestinationCard";

export interface Forecast {
  utc_offset_seconds: number;
  current?: { temperature_2m: number; weather_code: number; time: string };
  daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; weather_code: number[] };
}

/** WMO weather codes, grouped the way a person would describe the sky. */
export function wmo(code: number | undefined): { icon: IconName; en: string; fr: string } {
  if (code == null) return { icon: "temp", en: "—", fr: "—" };
  if (code === 0) return { icon: "sun", en: "Clear", fr: "Dégagé" };
  if (code <= 2) return { icon: "sun", en: "Mostly sunny", fr: "Plutôt ensoleillé" };
  if (code === 3) return { icon: "cloud", en: "Cloudy", fr: "Nuageux" };
  if (code <= 48) return { icon: "cloud", en: "Fog", fr: "Brouillard" };
  if (code <= 67) return { icon: "drop", en: "Rain", fr: "Pluie" };
  if (code <= 77) return { icon: "cloud", en: "Snow", fr: "Neige" };
  if (code <= 82) return { icon: "drop", en: "Showers", fr: "Averses" };
  if (code <= 86) return { icon: "cloud", en: "Snow showers", fr: "Averses de neige" };
  return { icon: "alert", en: "Storms", fr: "Orages" };
}

export function useForecast(d: Destination | null) {
  return useFetch<Forecast>(d ? `/api/forecast?lat=${d.lat}&lon=${d.lon}` : null);
}

export function useRates() {
  return useFetch<{ rates: Record<string, number>; date: string }>("/api/rates");
}

/** Ticks every 30 s so local times stay right. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function localTime(offsetSeconds: number, now: number, lang: "en" | "fr") {
  const d = new Date(now + offsetSeconds * 1000);
  return d.toLocaleTimeString(lang === "fr" ? "fr-FR" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
}

/** A pulsing dot that says "this is live data". */
export function LiveDot({ label }: { label?: string }) {
  const { tr } = useT();
  return (
    <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold tracking-wide text-sage-700 uppercase">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage-500 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-sage-600" />
      </span>
      {label ?? tr("Live", "En direct")}
    </span>
  );
}

/** One destination, right now: weather, local time, money. */
export function LiveTile({ d, rates }: { d: Destination; rates: Record<string, number> | undefined }) {
  const { tr, lang } = useT();
  const photo = usePhoto(d);
  const fc = useForecast(d);
  const now = useNow();
  const c = fc.data?.current;
  const w = wmo(c?.weather_code);
  const r = d.currency === "EUR" ? 1 : rates?.[d.currency];
  return (
    <Link href={`/destinations/${d.id}`} className="card card-hover group flex overflow-hidden press">
      <Photo src={photo.data?.src} alt={d.name} className="w-[38%] shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <p className="truncate text-[12.5px] text-ink-3">{flag(d.countryCode)} {countryName(d.countryCode, lang)}</p>
        <p className="display truncate text-[18px] leading-tight">{dname(d, lang)}</p>
        <div className="mt-auto pt-3">
          {fc.loading && !c ? (
            <Skeleton className="h-7 w-28" />
          ) : c ? (
            <p className="flex items-center gap-2">
              <Icon name={w.icon} size={20} className={w.icon === "sun" ? "text-ochre" : "text-ink-3"} />
              <span className="display num text-[26px] leading-none">{Math.round(c.temperature_2m)}°</span>
              <span className="truncate text-[12.5px] text-ink-3">{lang === "fr" ? w.fr : w.en}</span>
            </p>
          ) : (
            <p className="text-[12.5px] text-ink-3">{tr("Weather unavailable", "Météo indisponible")}</p>
          )}
          <p className="num mt-1.5 flex flex-wrap gap-x-3 text-[12.5px] text-ink-2">
            {fc.data && (
              <span className="inline-flex items-center gap-1"><Icon name="clock" size={12} className="text-ink-3" />{localTime(fc.data.utc_offset_seconds, now, lang)}</span>
            )}
            {d.currency !== "EUR" && r ? <span>1 € = {fmtNum(r, lang, r < 10 ? 2 : 0)} {d.currency}</span> : d.currency === "EUR" ? <span>{tr("Pay in euros", "Paiement en euros")}</span> : null}
          </p>
        </div>
      </div>
    </Link>
  );
}

/** Seven-day strip for a destination page. */
export function WeekStrip({ d, className }: { d: Destination; className?: string }) {
  const { lang } = useT();
  const fc = useForecast(d);
  if (fc.loading && !fc.data) return <Skeleton className={cx("h-[86px]", className)} />;
  if (!fc.data) return null;
  const days = fc.data.daily.time.map((t, i) => ({ t, max: fc.data!.daily.temperature_2m_max[i], min: fc.data!.daily.temperature_2m_min[i], w: wmo(fc.data!.daily.weather_code[i]) }));
  return (
    <div className={cx("grid grid-cols-7 gap-1", className)}>
      {days.map((x, i) => (
        <div key={x.t} className="flex flex-col items-center gap-1 rounded-[var(--radius-md)] py-2" style={{ animation: `fade-up 300ms ${i * 40}ms both` }}>
          <span className="text-[12px] font-semibold text-ink-3 uppercase">{new Date(x.t + "T12:00:00").toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { weekday: "short" }).replace(".", "")}</span>
          <Icon name={x.w.icon} size={18} className={x.w.icon === "sun" ? "text-ochre" : "text-ink-3"} />
          <span className="num text-[13px] font-semibold">{Math.round(x.max)}°</span>
          <span className="num text-[11.5px] text-ink-3">{Math.round(x.min)}°</span>
        </div>
      ))}
    </div>
  );
}
