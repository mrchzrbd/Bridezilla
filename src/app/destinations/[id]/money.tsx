"use client";

import { useState } from "react";
import Link from "next/link";
import type { Destination } from "@/data/types";
import { BIGMAC, BIGMAC_DATE, EUR_PER_USD } from "@/data/bigmac";
import { PlugSocket } from "@/components/Plug";
import { FRENCH_OK, knowhow, type Knowhow } from "@/data/knowhow";
import { fmtMoney, fmtNum, useT } from "@/lib/i18n";
import { priceLevel } from "@/lib/live";
import { useFetch } from "@/lib/useFetch";
import { Icon, type IconName } from "@/components/Icon";
import { cx } from "@/components/ui";

/**
 * Paris reference prices (our own reading of typical Paris prices, December 2026).
 * "there" = Paris price x the World Bank price level of that country vs France,
 * except the fast-food menu, which follows the measured Big Mac price.
 */
const BASKET: { k: string; icon: IconName; en: string; fr: string; paris: number; bigmac?: boolean }[] = [
  { k: "coffee", icon: "sun", en: "Espresso at a café", fr: "Expresso en terrasse", paris: 2.5 },
  { k: "water", icon: "drop", en: "Big bottle of water", fr: "Grande bouteille d'eau", paris: 1 },
  { k: "mcdo", icon: "fork", en: "McDonald's meal", fr: "Menu McDo", paris: 12, bigmac: true },
  { k: "lunch", icon: "fork", en: "Simple lunch out", fr: "Déjeuner simple", paris: 16 },
  { k: "beer", icon: "wave", en: "Beer at a bar", fr: "Bière au bar", paris: 8 },
  { k: "cocktail", icon: "sparkle", en: "Cocktail", fr: "Cocktail", paris: 14 },
  { k: "dinner", icon: "ring", en: "Nice dinner for two", fr: "Bon dîner à deux", paris: 120 },
  { k: "taxi", icon: "car", en: "Taxi, 10 km", fr: "Taxi, 10 km", paris: 30 },
  { k: "massage", icon: "sparkle", en: "One-hour massage", fr: "Massage d'une heure", paris: 85 },
];

export function MoneyThere({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const pl = priceLevel(d.countryCode);
  const bm = BIGMAC[d.countryCode];
  const bmFr = BIGMAC.FR;
  const bmRatio = bm && bmFr ? bm.usd / bmFr.usd : null;
  const level = pl?.level ?? bmRatio ?? null;
  const rates = useFetch<{ rates: Record<string, number>; date: string }>("/api/rates");
  const rate = d.currency === "EUR" ? 1 : rates.data?.rates[d.currency] ?? null;
  const [spend, setSpend] = useState(100);
  const [eur, setEur] = useState(50);

  if (!level) {
    return <p className="text-[15.5px] text-ink-3">{tr("No price data for this country yet.", "Pas encore de données de prix pour ce pays.")}</p>;
  }
  const there = (it: (typeof BASKET)[number]) => it.paris * (it.bigmac && bmRatio ? bmRatio : level);
  const further = 1 / level;
  const local = (x: number) => (rate && d.currency !== "EUR" ? `${fmtNum(x * rate, lang, x * rate < 100 ? 1 : 0)} ${d.currency}` : null);
  const max = Math.max(...BASKET.map((it) => Math.max(it.paris, there(it))));
  const count = (price: number) => Math.floor(spend / price);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* headline */}
        <div className={cx("flex flex-col justify-between rounded-[20px] p-6", further >= 1.15 ? "bg-sage-700 text-white" : further <= 0.87 ? "bg-clay-600 text-white" : "bg-ink text-ivory")}>
          <div>
            <p className="text-[14.5px] opacity-75">{tr("Your euro there", "Votre euro là-bas")}</p>
            <p className="display num mt-1 text-[56px] leading-none">{further >= 1 ? `×${fmtNum(further, lang, 1)}` : `−${Math.round((1 - further) * 100)} %`}</p>
            <p className="mt-2 text-[16px] opacity-90">
              {further >= 1.05
                ? tr(`Everyday things cost about ${Math.round(level * 100)}% of Paris prices.`, `Le quotidien coûte environ ${Math.round(level * 100)} % des prix de Paris.`)
                : further <= 0.95
                  ? tr(`Everyday things cost about ${Math.round((level - 1) * 100)}% more than in Paris.`, `Le quotidien coûte environ ${Math.round((level - 1) * 100)} % de plus qu'à Paris.`)
                  : tr("Prices feel about like home.", "Les prix ressemblent à ceux de la maison.")}
            </p>
          </div>
          {bm && bmFr && (
            <div className="mt-6 flex items-end gap-5 border-t border-white/20 pt-4">
              <div>
                <p className="text-[13.5px] opacity-70">Big Mac {tr("there", "là-bas")}</p>
                <p className="num text-[22px] font-semibold">{fmtMoney(Math.round(bm.usd * EUR_PER_USD * 100) / 100, lang, "EUR", 2)}</p>
                <p className="num text-[13px] opacity-70">{fmtNum(bm.local, lang, bm.local < 100 ? 2 : 0)} {bm.cur}</p>
              </div>
              <div>
                <p className="text-[13.5px] opacity-70">{tr("in France", "en France")}</p>
                <p className="num text-[22px] font-semibold">{fmtMoney(Math.round(bmFr.usd * EUR_PER_USD * 100) / 100, lang, "EUR", 2)}</p>
                <p className="text-[13px] opacity-70">{tr("euro-area price", "prix zone euro")}</p>
              </div>
            </div>
          )}
        </div>

        {/* spend slider */}
        <div className="rounded-[20px] border border-line bg-white p-5">
          <div className="flex items-baseline justify-between">
            <p className="text-[15.5px] font-semibold">{tr("What does", "Que permettent")} <span className="num text-clay-600">{fmtMoney(spend, lang)}</span> {tr("buy?", "?")}</p>
            {local(spend) && <span className="num text-[14px] text-ink-3">= {local(spend)}</span>}
          </div>
          <input type="range" min={20} max={500} step={10} value={spend} onChange={(e) => setSpend(Number(e.target.value))} className="mt-3 w-full accent-[var(--color-clay-600)]" />
          <div className="mt-3 grid grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-2 text-[14.5px]">
            <span />
            <span className="text-right text-[13px] text-ink-3">Paris</span>
            <span className="text-right text-[13px] font-semibold text-ink-2">{d.name.split(/ & | and /)[0]}</span>
            {BASKET.filter((it) => ["coffee", "cocktail", "dinner", "massage"].includes(it.k)).map((it) => (
              <Row3 key={it.k} icon={it.icon} label={lang === "fr" ? it.fr : it.en} a={count(it.paris)} b={count(there(it))} />
            ))}
          </div>
        </div>
      </div>

      {/* basket */}
      <div className="rounded-[20px] border border-line bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center gap-4 text-[13.5px] text-ink-3">
          <span className="flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-ink/25" />Paris</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-5 rounded-full bg-clay-500" />{d.name.split(/ & | and /)[0]}</span>
        </div>
        <ul className="space-y-2.5">
          {BASKET.map((it) => {
            const t = there(it);
            return (
              <li key={it.k} className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[200px_minmax(0,1fr)_150px]">
                <span className="flex items-center gap-2 truncate text-[15px]"><Icon name={it.icon} size={17} className="shrink-0 text-ink-3" />{lang === "fr" ? it.fr : it.en}</span>
                <span className="relative h-5">
                  <span className="absolute top-0 left-0 h-2 rounded-full bg-ink/20" style={{ width: `${(it.paris / max) * 100}%` }} />
                  <span className="absolute top-3 left-0 h-2 rounded-full bg-clay-500 transition-[width] duration-500" style={{ width: `${(t / max) * 100}%` }} />
                </span>
                <span className="text-right">
                  <span className="num text-[15.5px] font-semibold">{fmtMoney(t < 10 ? Math.round(t * 10) / 10 : Math.round(t), lang, "EUR", t < 10 ? 1 : 0)}</span>
                  <span className="num ml-1.5 text-[13px] text-ink-3 line-through">{fmtMoney(it.paris, lang, "EUR", it.paris < 10 ? 1 : 0)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* converter */}
      {d.currency !== "EUR" && (
        <div className="flex flex-wrap items-center gap-3 rounded-[20px] bg-linen/70 p-4">
          <Icon name="euro" size={18} className="text-ink-3" />
          <input type="number" min={0} value={eur} onChange={(e) => setEur(Math.max(0, Number(e.target.value)))} className="field num !h-10 !w-28 text-[17px] font-semibold" aria-label="EUR" />
          <span className="text-[15.5px] font-semibold">€ =</span>
          <span className="num text-[20px] font-semibold">{rate ? `${fmtNum(eur * rate, lang, eur * rate < 100 ? 2 : 0)} ${d.currency}` : "…"}</span>
          <span className="flex-1" />
          {rate && <span className="num text-[13.5px] text-ink-3">1 € = {fmtNum(rate, lang, rate < 10 ? 3 : 0)} {d.currency} · {tr("rate of", "taux du")} {rates.data?.date}</span>}
        </div>
      )}

      <p className="text-[13px] leading-relaxed text-ink-3">
        {tr("Estimates: Paris reference prices × ", "Estimations : prix de référence à Paris × ")}
        {pl ? tr(`World Bank price level ${pl.year}`, `niveau des prix Banque mondiale ${pl.year}`) : tr("Big Mac ratio", "ratio Big Mac")}
        {bm ? ` · Big Mac: The Economist, ${BIGMAC_DATE}` : ""} · {tr("live rate: European Central Bank", "taux du jour : Banque centrale européenne")}.{" "}
        {tr("Tourist spots and resorts charge more than these local averages.", "Les lieux touristiques et les resorts sont plus chers que ces moyennes.")}{" "}
        <Link href="/sources" className="underline">{tr("Sources", "Sources")}</Link>
      </p>
    </div>
  );
}

function Row3({ icon, label, a, b }: { icon: IconName; label: string; a: number; b: number }) {
  return (
    <>
      <span className="flex items-center gap-2 truncate"><Icon name={icon} size={17} className="shrink-0 text-ink-3" />{label}</span>
      <span className="num text-right text-[16px] text-ink-3">{a}</span>
      <span className={cx("num text-right text-[17px] font-semibold", b > a ? "text-sage-700" : b < a ? "text-clay-600" : "")}>{b}</span>
    </>
  );
}

/* ================================================================== know before you go */

/** Sunrise and sunset (local clock) in the middle of a month, from latitude, longitude and the UTC offset. */
export function sunTimes(lat: number, lon: number, month: number, utcOffset: number) {
  const N = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349][month - 1];
  const r = Math.PI / 180;
  const decl = 23.44 * Math.sin(((360 / 365) * (N - 81)) * r);
  const cosH = (Math.sin(-0.83 * r) - Math.sin(lat * r) * Math.sin(decl * r)) / (Math.cos(lat * r) * Math.cos(decl * r));
  if (cosH < -1) return { rise: null, set: null, hours: 24 };
  if (cosH > 1) return { rise: null, set: null, hours: 0 };
  const H = Math.acos(cosH) / r / 15;
  const noon = 12 - lon / 15 + utcOffset;
  const fmt = (h: number) => {
    const x = ((h % 24) + 24) % 24;
    return `${Math.floor(x)}:${String(Math.round((x % 1) * 60) % 60).padStart(2, "0")}`;
  };
  return { rise: fmt(noon - H), set: fmt(noon + H), hours: 2 * H };
}

export function KnowBefore({ d, month }: { d: Destination; month: number }) {
  const { tr, lang } = useT();
  const k = knowhow(d.countryCode);
  const parisOffset = month >= 4 && month <= 10 ? 2 : 1;
  const sun = sunTimes(d.lat, d.lon, month, parisOffset + d.timeDiff);
  const letters = k?.plugs.split(/,\s*/) ?? [];
  const noAdapter = k ? letters.some((x) => FRENCH_OK.has(x)) && k.volts >= 220 : null;
  const TIP: Record<Knowhow["tip"], { en: string; fr: string }> = {
    none: { en: "Not expected", fr: "Pas d'usage" },
    round: { en: "Round up", fr: "Arrondir" },
    "10": { en: "About 10%", fr: "Environ 10 %" },
    "15": { en: "15%", fr: "15 %" },
    "20": { en: "18–20%, expected", fr: "18–20 %, attendu" },
  };
  const tiles: { icon: IconName; label: string; big: string; small?: string; tone?: "good" | "warn"; visual?: React.ReactNode; wide?: boolean }[] = [];
  if (k) {
    tiles.push({ icon: "info", label: tr("Plugs", "Prises"), big: `${tr("Type", "Type")} ${k.plugs}`, small: noAdapter ? tr(`Your plugs fit · ${k.volts} V`, `Vos prises marchent · ${k.volts} V`) : tr(`Bring an adapter · ${k.volts} V`, `Prévoir un adaptateur · ${k.volts} V`), tone: noAdapter ? "good" : "warn", wide: true,
      visual: (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          {letters.map((x) => (
            <span key={x} className="flex flex-col items-center gap-0.5">
              <PlugSocket type={x} size={72} ok={FRENCH_OK.has(x)} />
              <span className="text-[15px] font-semibold text-ink-2">{x}</span>
            </span>
          ))}
          <span className="mx-1 self-center text-ink-4">vs</span>
          <span className="flex flex-col items-center gap-0.5 opacity-70">
            <PlugSocket type="E" size={52} ok />
            <span className="text-[12.5px] text-ink-3">{tr("home", "chez vous")}</span>
          </span>
        </div>
      ) });
    tiles.push({ icon: "drop", label: tr("Tap water", "Eau du robinet"), big: k.water === "yes" ? tr("Drinkable", "Potable") : k.water === "mostly" ? tr("Mostly fine", "Souvent potable") : tr("Bottled only", "En bouteille"), small: k.water === "no" ? tr("Ice and salads too", "Glaçons et crudités aussi") : k.water === "mostly" ? tr("Ask locally", "Demandez sur place") : undefined, tone: k.water === "yes" ? "good" : k.water === "no" ? "warn" : undefined });
    tiles.push({ icon: "car", label: tr("Driving", "Conduite"), big: k.left ? tr("On the left", "À gauche") : tr("On the right", "À droite"), small: k.left ? tr("Take it slow the first day", "Doucement le premier jour") : tr("Like at home", "Comme chez vous"), tone: k.left ? "warn" : undefined,
      visual: (
        <svg viewBox="0 0 80 28" className="mt-3 h-10 w-28" aria-hidden>
          <rect x={0} y={4} width={80} height={20} rx={3} className="fill-ink/80" />
          <line x1={4} y1={14} x2={76} y2={14} stroke="white" strokeDasharray="6 5" strokeWidth={1.4} />
          <rect x={k.left ? 14 : 14} y={k.left ? 6.5 : 15.5} width={16} height={6} rx={2} className="fill-clay-400" />
        </svg>
      ) });
    tiles.push({ icon: "wallet", label: tr("Tipping", "Pourboire"), big: TIP[k.tip][lang], small: k.tip === "20" ? tr("Added to most bills", "S'ajoute à l'addition") : undefined });
    if (k.sos) tiles.push({ icon: "shield", label: tr("Emergency", "Urgences"), big: k.sos, small: tr("Save it in your phones", "À enregistrer dans vos téléphones") });
  }
  tiles.push({
    icon: "sun",
    label: tr("Daylight, your month", "Lumière, votre mois"),
    big: sun.rise ? `${sun.rise} → ${sun.set}` : sun.hours ? tr("Midnight sun", "Soleil de minuit") : tr("Polar night", "Nuit polaire"),
    small: tr(`${Math.round(sun.hours)} h of daylight`, `${Math.round(sun.hours)} h de jour`),
  });
  return (
    <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
      {tiles.map((t) => (
        <div key={t.label} className={cx("rounded-[18px] border border-line bg-white p-5", t.wide && "min-[420px]:col-span-2 lg:col-span-1 lg:row-span-2")}>
          <p className="flex items-center gap-2 text-[15px] font-medium text-ink-3"><Icon name={t.icon} size={17} />{t.label}</p>
          <p className={cx("display mt-2 text-[26px] leading-tight", t.tone === "good" && "text-sage-700", t.tone === "warn" && "text-clay-600")}>{t.big}</p>
          {t.small && <p className="mt-1 text-[15px] text-ink-2">{t.small}</p>}
          {t.visual}
        </div>
      ))}
    </div>
  );
}
