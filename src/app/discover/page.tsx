"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ALL } from "@/data/destinations";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { Skeleton, cx } from "@/components/ui";
import { Workspace } from "./Workspace";
import { IDS, sectionHref, type SectionId } from "./nav";
import { Overview } from "./Overview";
import { BudgetSection, CompareSection, EntrySection, MapSection, WhenSection } from "./Sections";
import { InspirationSection } from "./Inspiration";
import { Builder } from "./Builder";
import { IdeasSection, TripsSection } from "./Ideas";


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
  const section: SectionId = raw && IDS.includes(raw) ? raw : sp.has("t") ? "build" : legacy ? "places" : "overview";
  const tripMonth = s.trip.start ? Number(s.trip.start.slice(5, 7)) : 7;
  const m = Number(sp.get("m")?.split(",")[0]);
  const month = m >= 1 && m <= 12 ? m : tripMonth;
  const monthParam = sp.get("m") ? month : null;

  const items: { id: SectionId; label: string; count?: number }[] = [
    { id: "overview", label: tr("Discover", "Découvrir") },
    { id: "build", label: tr("Build a trip", "Composer un voyage") },
    { id: "trips", label: tr("Our trips", "Nos voyages"), count: Object.keys(s.trips ?? {}).length || undefined },
    { id: "ideas", label: tr("Ideas", "Idées"), count: ALL.length },
    { id: "places", label: tr("Catalogue", "Catalogue") },
    { id: "map", label: tr("Map", "Carte") },
    { id: "when", label: tr("When to go", "Quand partir") },
    { id: "budget", label: tr("Budget", "Budget") },
    { id: "entry", label: tr("Entry and visas", "Entrée et visas") },
    { id: "compare", label: tr("Compare", "Comparer"), count: s.shortlist.length || undefined },
    { id: "inspiration", label: tr("Inspiration wall", "Mur d'inspiration") },
  ];
  const current = section === "collections" ? "overview" : section;

  return (
    <div>
      {/* Explore's own menu: one row of tabs under the main header, never a second sidebar */}
      <nav
        aria-label={tr("Explore sections", "Sections d'Explorer")}
        className="scroll-x sticky top-16 z-30 -mx-4 mb-6 flex items-center gap-1 border-b border-line bg-ivory/95 px-4 backdrop-blur md:-mx-6 md:px-6"
      >
        {items.map((it) => {
          const on = it.id === current;
          return (
            <Link
              key={it.id}
              href={sectionHref(it.id, monthParam)}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={cx(
                "relative flex shrink-0 items-center gap-1.5 px-3 py-3.5 text-[15.5px] whitespace-nowrap transition-colors",
                on ? "font-semibold text-ink" : "font-medium text-ink-3 hover:text-ink",
              )}
            >
              {it.label}
              {it.count != null && <span className="num text-[13.5px] text-ink-3">{it.count}</span>}
              {on && <span className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-ink" />}
            </Link>
          );
        })}
      </nav>

      <div className="min-w-0">
        {section === "build" && <Builder />}
        {section === "trips" && <TripsSection month={month} />}
        {section === "ideas" && <IdeasSection month={month} />}
        {section === "overview" && <Overview month={month} />}
        {section === "collections" && <Overview month={month} />}
        {section === "places" && <Workspace />}
        {section === "map" && <MapSection month={month} />}
        {section === "when" && <WhenSection month={month} />}
        {section === "budget" && <BudgetSection month={month} />}
        {section === "entry" && <EntrySection month={month} />}
        {section === "compare" && <CompareSection month={month} />}
        {section === "inspiration" && <InspirationSection />}
      </div>
    </div>
  );
}
