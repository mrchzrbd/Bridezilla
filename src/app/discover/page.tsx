"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ALL } from "@/data/destinations";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { Icon, type IconName } from "@/components/Icon";
import { Skeleton, cx } from "@/components/ui";
import { Workspace } from "./Workspace";
import { IDS, sectionHref, type SectionId } from "./nav";
import { Landing } from "./Landing";
import { Overview } from "./Overview";
import { BudgetSection, CompareSection, EntrySection, MapSection, WhenSection } from "./Sections";


/**
 * Explore is a hub: a menu of sections inside the page on the left, and a dashboard of
 * widgets as the overview. Each widget opens its own full section.
 */
export default function DiscoverPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[70svh] w-full" />}>
      <Hub />
    </Suspense>
  );
}

function Hub() {
  const sp = useSearchParams();
  const { s } = useStore();
  const { tr } = useT();
  const raw = sp.get("s") as SectionId | null;
  // old links with filters but no section land on the full list
  const legacy = !raw && ["q", "v", "vibe", "r", "region", "b", "h", "direct", "visa", "warm", "easy", "c", "view", "sort"].some((k) => sp.has(k));
  const section: SectionId = raw && IDS.includes(raw) ? raw : legacy ? "places" : "overview";
  const tripMonth = s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7;
  const m = Number(sp.get("m")?.split(",")[0]);
  const month = m >= 1 && m <= 12 ? m : tripMonth;
  const monthParam = sp.get("m") ? month : null;

  const items: { id: SectionId; icon: IconName; label: string; count?: number }[] = [
    { id: "overview", icon: "grid", label: tr("Overview", "Vue d'ensemble") },
    { id: "places", icon: "list", label: tr("All places", "Tous les lieux"), count: ALL.length },
    { id: "map", icon: "map", label: tr("Map from Paris", "Carte depuis Paris") },
    { id: "when", icon: "calendar", label: tr("When to go", "Quand partir") },
    { id: "budget", icon: "wallet", label: tr("Budget", "Budget") },
    { id: "entry", icon: "passport", label: tr("Entry and visas", "Entrée et visas") },
    { id: "collections", icon: "layers", label: tr("Collections", "Collections") },
    { id: "compare", icon: "sliders", label: tr("Compare", "Comparer") },
  ];

  return (
    <div className="lg:grid lg:grid-cols-[212px_minmax(0,1fr)] lg:gap-8">
      {/* in-page menu: a sidebar on desktop, a scrolling tab bar on phones */}
      <aside className="lg:sticky lg:top-20 lg:self-start" aria-label={tr("Explore sections", "Sections d'Explorer")}>
        <p className="mb-2 hidden px-3 text-[11px] font-semibold tracking-[.08em] text-ink-3 uppercase lg:block">{tr("Explore", "Explorer")}</p>
        <nav className="scroll-x sticky top-16 z-20 -mx-4 flex gap-1 border-b border-line bg-ivory/95 px-4 py-2 backdrop-blur lg:static lg:mx-0 lg:flex-col lg:gap-0.5 lg:border-0 lg:bg-transparent lg:p-0">
          {items.map((it) => {
            const on = it.id === section;
            const count = it.id === "compare" ? s.shortlist.length || undefined : it.count;
            return (
              <Link
                key={it.id}
                href={sectionHref(it.id, monthParam)}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "flex shrink-0 items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] font-medium whitespace-nowrap transition-colors",
                  on ? "bg-ink text-ivory" : "text-ink-2 hover:bg-linen",
                )}
              >
                <Icon name={it.icon} size={16} />
                <span className="flex-1">{it.label}</span>
                {count != null && <span className={cx("num text-[12px]", on ? "text-ivory/70" : "text-ink-3")}>{count}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="mt-5 hidden rounded-[14px] bg-linen p-4 lg:block">
          <p className="text-[13px] font-semibold">{tr("Your shortlist", "Votre sélection")}</p>
          <p className="mt-1 text-[12.5px] text-ink-3">
            {s.shortlist.length
              ? tr(`${s.shortlist.length} places, ${Object.values(s.hearts).filter((h) => h.length >= 2).length} liked by both`, `${s.shortlist.length} lieux, ${Object.values(s.hearts).filter((h) => h.length >= 2).length} aimés par vous deux`)
              : tr("Nothing yet. Tap Shortlist on any place.", "Rien pour l'instant. Touchez Sélection sur un lieu.")}
          </p>
          <Link href="/shortlist" className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-clay-600 hover:underline">
            {tr("Open in Together", "Ouvrir dans À deux")} →
          </Link>
        </div>
      </aside>

      <div className="min-w-0 pt-5 lg:pt-0">
        {section === "overview" && <Overview month={month} />}
        {section === "places" && <Workspace />}
        {section === "map" && <MapSection month={month} />}
        {section === "when" && <WhenSection month={month} />}
        {section === "budget" && <BudgetSection month={month} />}
        {section === "entry" && <EntrySection month={month} />}
        {section === "collections" && <Landing month={month} />}
        {section === "compare" && <CompareSection month={month} />}
      </div>
    </div>
  );
}
