"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { Icon, type IconName } from "@/components/Icon";

const KEY = "hq-howto-dest";

/**
 * A four-step "how this page works" strip for a first visit. Each step jumps to its section.
 * It hides itself once closed (on this device only) and can be brought back from the "?" button.
 */
export function HowTo() {
  const { tr } = useT();
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => setOpen(localStorage.getItem(KEY) !== "closed"), []);
  const close = () => { localStorage.setItem(KEY, "closed"); setOpen(false); };
  const steps: { n: number; icon: IconName; t: string; b: string; href: string }[] = [
    { n: 1, icon: "heart", t: tr("Is it for us?", "Est-ce pour nous ?"), b: tr("The 8 tiles: season, flight, budget, papers", "Les 8 cases : saison, vol, budget, papiers"), href: "#glance" },
    { n: 2, icon: "star", t: tr("What would we do?", "Qu'y ferait-on ?"), b: tr("Browse, tap “Want” on what you like", "Parcourez, touchez « Envie »"), href: "#do" },
    { n: 3, icon: "bed", t: tr("Where, and how?", "Où dormir, comment y aller ?"), b: tr("Live hotel prices, flights for your dates", "Hôtels en direct, vols à vos dates"), href: "#stay" },
    { n: 4, icon: "calendar", t: tr("Plan the days", "Planifier les jours"), b: tr("Day by day, then send it to the Planner", "Jour par jour, puis vers le Planner"), href: "#days" },
  ];
  if (open === null) return null;
  if (!open) {
    return (
      <button onClick={() => { localStorage.removeItem(KEY); setOpen(true); }} className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-3 hover:text-ink">
        <span className="grid size-5 place-items-center rounded-full bg-linen text-[11px]">?</span>{tr("How this page works", "Comment marche cette page")}
      </button>
    );
  }
  return (
    <div className="mt-4 rounded-[18px] bg-sage-50 p-3 md:p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <p className="text-[14px] font-semibold text-sage-900">{tr("New here? This page answers 4 questions, in order", "Première visite ? Cette page répond à 4 questions, dans l'ordre")}</p>
        <button onClick={close} className="text-[12.5px] font-semibold text-sage-800 hover:underline">{tr("Got it", "Compris")}</button>
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s) => (
          <li key={s.n}>
            <a href={s.href} className="flex h-full items-start gap-3 rounded-[14px] bg-white p-3 transition-shadow hover:shadow-[var(--shadow-2)]">
              <span className="num grid size-8 shrink-0 place-items-center rounded-full bg-sage-600 text-[14px] font-bold text-white">{s.n}</span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-[14px] font-semibold"><Icon name={s.icon} size={14} className="text-clay-500" />{s.t}</span>
                <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-3">{s.b}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
