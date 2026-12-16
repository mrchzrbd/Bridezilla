"use client";

import { useMemo, useState } from "react";
import type { Destination, Level } from "@/data/types";
import { useStore } from "@/lib/store";
import { fmtMoney, useT } from "@/lib/i18n";
import { priceLevel, bookingLinks } from "@/lib/live";
import { Icon, type IconName } from "@/components/Icon";
import { PopNumber, Range, cx } from "@/components/ui";
import { SourceLine } from "@/components/Trust";
import { useTripDates } from "./decide";

type Food = "local" | "mix" | "fine";

const PARTS: { k: string; icon: IconName; en: string; fr: string; color: string }[] = [
  { k: "flights", icon: "plane", en: "Flights", fr: "Vols", color: "#2f3a33" },
  { k: "stay", icon: "bed", en: "Hotel", fr: "Hôtel", color: "#c2643c" },
  { k: "food", icon: "fork", en: "Food & drinks", fr: "Repas et verres", color: "#d9a441" },
  { k: "fun", icon: "ticket", en: "Experiences", fr: "Expériences", color: "#6f8f78" },
  { k: "move", icon: "car", en: "Getting around", fr: "Déplacements", color: "#9aa89c" },
  { k: "extras", icon: "shield", en: "Insurance & extras", fr: "Assurance et extras", color: "#c9bfae" },
];

/** A budget you build by moving sliders, with every euro shown against your budget. */
export function BudgetBuilder({ d }: { d: Destination }) {
  const { tr, lang } = useT();
  const { s } = useStore();
  const { start, end, month, nights: tripNights } = useTripDates();
  const [nights, setNights] = useState(tripNights);
  const [hotel, setHotel] = useState<Level>(s.trip.level);
  const [food, setFood] = useState<Food>(s.trip.level === "luxury" ? "fine" : s.trip.level === "budget" ? "local" : "mix");
  const [fun, setFun] = useState(4);
  const [splurge, setSplurge] = useState(true);
  const summer = [6, 7, 8, 12].includes(month);
  const [fare, setFare] = useState(Math.round((summer ? d.flightCost[1] * 0.85 + d.flightCost[0] * 0.15 : (d.flightCost[0] + d.flightCost[1]) / 2) / 10) * 10);
  const pl = priceLevel(d.countryCode)?.level ?? 1;

  const unit = useMemo(() => {
    const night: Record<Level, number> = { budget: d.dailyCost.budget * 0.55, mid: d.dailyCost.mid * 0.55, luxury: d.dailyCost.luxury * 0.6 };
    const eat: Record<Food, number> = { local: Math.max(25, 70 * pl), mix: Math.max(45, 120 * pl), fine: Math.max(90, 230 * pl) };
    return { night, eat, exp: Math.max(50, 140 * Math.min(1.2, pl + 0.25)), big: Math.max(250, 500 * Math.min(1.1, pl + 0.3)), move: Math.max(12, 40 * pl) };
  }, [d, pl]);

  const parts: Record<string, number> = {
    flights: fare * 2,
    stay: unit.night[hotel] * nights,
    food: unit.eat[food] * (nights + 1),
    fun: fun * unit.exp + (splurge ? unit.big : 0),
    move: unit.move * nights + 80,
  };
  const sub = Object.values(parts).reduce((a, b) => a + b, 0);
  parts.extras = Math.round(sub * 0.04 + 150);
  const total = Math.round((sub + parts.extras) / 10) * 10;
  const budget = s.trip.budget;
  const scale = Math.max(total, budget) * 1.04;
  const left = budget - total;
  const links = bookingLinks(d, { from: "PAR", start, end });

  const Choice = <T extends string>({ value, set, options }: { value: T; set: (v: T) => void; options: { v: T; t: string; sub: string }[] }) => (
    <div className="grid grid-cols-3 gap-2">
      {options.map((o) => (
        <button key={o.v} onClick={() => set(o.v)} aria-pressed={value === o.v} className={cx("rounded-[14px] border p-2.5 text-left transition-colors", value === o.v ? "border-ink bg-ink text-ivory" : "border-line bg-white hover:bg-linen")}>
          <span className="block text-[14.5px] font-semibold">{o.t}</span>
          <span className={cx("num block text-[13.5px]", value === o.v ? "text-ivory/70" : "text-ink-3")}>{o.sub}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* the answer */}
      <div className="rounded-[22px] bg-white p-5 shadow-[var(--shadow-1)] md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[14.5px] text-ink-3">{tr(`Your trip for two, ${nights} nights`, `Votre voyage à deux, ${nights} nuits`)}</p>
            <p className="display num text-[52px] leading-none md:text-[64px]"><PopNumber value={fmtMoney(total, lang)} /></p>
          </div>
          <div className={cx("rounded-[16px] px-4 py-3 text-right", left >= 0 ? "bg-sage-50 text-sage-800" : "bg-clay-100 text-clay-800")}>
            <p className="display num text-[28px] leading-none">{left >= 0 ? "+" : "−"}{fmtMoney(Math.abs(left), lang)}</p>
            <p className="text-[14px]">{left >= 0 ? tr(`left from your ${fmtMoney(budget, lang)}`, `restants sur ${fmtMoney(budget, lang)}`) : tr(`over your ${fmtMoney(budget, lang)}`, `au-dessus de ${fmtMoney(budget, lang)}`)}</p>
          </div>
        </div>
        {/* stacked bar with the budget line */}
        <div className="relative mt-6">
          <div className="flex h-11 overflow-hidden rounded-[12px]">
            {PARTS.map((p) => (
              <div key={p.k} className="group relative h-full transition-[width] duration-500" style={{ width: `${(parts[p.k] / scale) * 100}%`, background: p.color }} title={`${lang === "fr" ? p.fr : p.en} ${fmtMoney(parts[p.k], lang)}`}>
                {parts[p.k] / scale > 0.08 && <Icon name={p.icon} size={16} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white/90" />}
              </div>
            ))}
          </div>
          <div className="absolute -top-2 -bottom-2 w-0.5 bg-ink transition-[left] duration-500" style={{ left: `${(budget / scale) * 100}%` }}>
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[12.5px] font-semibold whitespace-nowrap">{tr("budget", "budget")}</span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
          {PARTS.map((p) => (
            <div key={p.k} className="flex items-center gap-2 text-[14.5px]">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
              <span className="text-ink-2">{lang === "fr" ? p.fr : p.en}</span>
              <span className="num ml-auto font-semibold">{fmtMoney(Math.round(parts[p.k] / 10) * 10, lang)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* the knobs */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-5 p-5">
          <Range label={tr("Nights there", "Nuits sur place")} min={5} max={21} value={nights} onChange={setNights} format={(v) => tr(`${v} nights`, `${v} nuits`)} />
          <div>
            <p className="label">{tr("Hotel", "Hôtel")}</p>
            <Choice
              value={hotel}
              set={setHotel}
              options={[
                { v: "budget", t: tr("Simple", "Simple"), sub: `${fmtMoney(unit.night.budget, lang)}/${tr("night", "nuit")}` },
                { v: "mid", t: tr("Lovely", "Charmant"), sub: `${fmtMoney(unit.night.mid, lang)}/${tr("night", "nuit")}` },
                { v: "luxury", t: tr("Dream", "Rêve"), sub: `${fmtMoney(unit.night.luxury, lang)}/${tr("night", "nuit")}` },
              ]}
            />
          </div>
          <div>
            <p className="label">{tr("Eating out", "Restaurants")}</p>
            <Choice
              value={food}
              set={setFood}
              options={[
                { v: "local", t: tr("Like locals", "Comme les locaux"), sub: `${fmtMoney(unit.eat.local, lang)}/${tr("day", "jour")}` },
                { v: "mix", t: tr("A mix", "Un mélange"), sub: `${fmtMoney(unit.eat.mix, lang)}/${tr("day", "jour")}` },
                { v: "fine", t: tr("Nice tables", "Belles tables"), sub: `${fmtMoney(unit.eat.fine, lang)}/${tr("day", "jour")}` },
              ]}
            />
          </div>
        </div>
        <div className="card space-y-5 p-5">
          <Range label={tr("Flights, return per person", "Vols, A/R par personne")} min={d.flightCost[0]} max={Math.round(d.flightCost[1] * 1.3)} step={10} value={fare} onChange={setFare} format={(v) => fmtMoney(v, lang)} />
          <Range label={tr("Paid experiences (tours, classes, boat trips)", "Expériences payantes (visites, cours, bateau)")} min={0} max={12} value={fun} onChange={setFun} format={(v) => `${v} × ${fmtMoney(unit.exp, lang)}`} />
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] bg-linen/70 p-3">
            <span>
              <span className="block text-[15px] font-semibold">{tr("One big splurge", "Une grosse folie")}</span>
              <span className="text-[14px] text-ink-3">{tr(`private dinner, balloon, yacht… about ${fmtMoney(unit.big, lang)}`, `dîner privé, montgolfière, voilier… environ ${fmtMoney(unit.big, lang)}`)}</span>
            </span>
            <input type="checkbox" className="size-5 accent-clay-500" checked={splurge} onChange={(e) => setSplurge(e.target.checked)} />
          </label>
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <a href={links.flights} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm"><Icon name="plane" size={17} /> {tr("Real flight prices", "Vrais prix des vols")}</a>
            <a href="#stay" className="btn btn-ghost btn-sm"><Icon name="bed" size={17} /> {tr("Real hotel prices above", "Vrais prix des hôtels plus haut")}</a>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { t: tr("A day there, for two", "Une journée là-bas, à deux"), v: fmtMoney((parts.stay + parts.food + parts.move) / nights, lang), sub: tr("hotel, meals, getting around", "hôtel, repas, déplacements") },
          { t: tr("Per person", "Par personne"), v: fmtMoney(total / 2, lang), sub: tr("everything included", "tout compris") },
          { t: tr("Everyday prices vs France", "Prix du quotidien vs France"), v: `${Math.round(pl * 100)} %`, sub: pl < 0.8 ? tr("your euros go further", "vos euros vont plus loin") : pl > 1.1 ? tr("pricier than home", "plus cher qu'à la maison") : tr("about the same", "à peu près pareil") },
        ].map((x) => (
          <div key={x.t} className="rounded-[18px] bg-linen/70 p-4">
            <p className="text-[14px] text-ink-3">{x.t}</p>
            <p className="display num mt-1 text-[30px] leading-none">{x.v}</p>
            <p className="mt-1 text-[13.5px] text-ink-3">{x.sub}</p>
          </div>
        ))}
      </div>
      <SourceLine ids={pl !== 1 ? ["editorial", "worldbank"] : ["editorial"]} note={tr("estimates to plan with, not quotes; hotel and flight sections show live prices", "estimations pour s'organiser, pas des devis ; les sections hôtels et vols montrent les prix en direct")} />
    </div>
  );
}
