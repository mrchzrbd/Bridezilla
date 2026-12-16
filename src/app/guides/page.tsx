"use client";

import Link from "next/link";
import { useState } from "react";
import { GUIDES } from "@/data/guides";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/model";
import { useT } from "@/lib/i18n";
import { Icon } from "@/components/Icon";
import { cx } from "@/components/ui";

export default function GuidesPage() {
  const { tr, L } = useT();
  const [stage, setStage] = useState<Stage | "all">("all");
  const list = GUIDES.filter((g) => stage === "all" || g.stage === stage);
  return (
    <div>
      <header className="mb-8">
        <p className="eyebrow mb-1.5">{tr("Knowledge base", "Base de connaissances")}</p>
        <h1 className="display text-[34px] leading-tight md:text-[44px]">{tr("Guides", "Guides")}</h1>
        <p className="mt-1.5 max-w-2xl text-[16px] text-ink-3">
          {tr("Everything you'd otherwise open fifty tabs for, in plain words. Each destination also has its own live guide.", "Tout ce pour quoi vous auriez ouvert cinquante onglets, en mots simples. Chaque destination a aussi son propre guide en direct.")}
        </p>
      </header>
      <div className="scroll-x mb-6 flex gap-2">
        <button className="chip" aria-pressed={stage === "all"} onClick={() => setStage("all")}>{tr("All", "Tous")}</button>
        {STAGES.map((st) => (
          <button key={st} className="chip" aria-pressed={stage === st} onClick={() => setStage(st)}>{L(STAGE_LABEL[st])}</button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((g, i) => (
          <Link key={g.id} href={`/guides/${g.id}`} className={cx("card card-hover group flex flex-col p-6 press", i === 0 && stage === "all" && "bg-contour sm:col-span-2")} style={{ animation: `fade-up 400ms ${i * 40}ms both` }}>
            <span className="mb-4 grid h-11 w-11 place-items-center rounded-full bg-sage-50 text-sage-700"><Icon name={g.icon} size={20} /></span>
            <span className="eyebrow mb-1">{L(STAGE_LABEL[g.stage])} · {g.minutes} min</span>
            <span className="display text-[21px] leading-snug">{L(g.title)}</span>
            <span className="mt-1.5 flex-1 text-[15.5px] text-ink-3">{L(g.summary)}</span>
            <span className="link-more mt-4 text-[15px]"><span>{tr("Read", "Lire")}</span><Icon name="arrowRight" size={17} /></span>
          </Link>
        ))}
        <Link href="/discover" className="card card-hover bg-grain-clay group flex flex-col p-6 text-white press">
          <Icon name="compass" size={22} className="mb-4" />
          <span className="display text-[21px] leading-snug">{tr("Destination guides", "Guides des destinations")}</span>
          <span className="mt-1.5 flex-1 text-[15.5px] text-white/80">{tr("Weather, budget, visas, places and practical info for every destination, live.", "Météo, budget, visas, adresses et infos pratiques pour chaque destination, en direct.")}</span>
        </Link>
      </div>
    </div>
  );
}
