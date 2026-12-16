"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Destination } from "@/data/types";
import { useT } from "@/lib/i18n";
import { flag } from "@/lib/countries";
import { cx } from "@/components/ui";
import { stopViews, warmDest } from "@/lib/warm";
import { StopLeg } from "./decide";

/** Which stop of a multi-city trip the page is showing. Shared by every section, so one tap changes them all. */
const StopCtx = createContext<{ i: number; set: (i: number) => void; views: Destination[] } | null>(null);

export function StopProvider({ d, children }: { d: Destination; children: ReactNode }) {
  const [i, set] = useState(0);
  // one destination per stop, with the trip's id so likes and plans stay on the trip
  const views = useMemo(() => stopViews(d), [d]);
  // load the other cities in the background so switching tabs is instant
  useEffect(() => {
    if (views.length > 1) views.forEach((v) => warmDest(v));
  }, [views]);
  return <StopCtx.Provider value={{ i: Math.min(i, views.length - 1), set, views }}>{children}</StopCtx.Provider>;
}

/**
 * A section about one place. On a multi-city trip it shows a tab per city
 * (Lisbon · Madrid) and renders the section for the chosen one.
 */
export function PerStop({ d, children }: { d: Destination; children: (x: Destination) => ReactNode }) {
  const ctx = useContext(StopCtx);
  const { lang } = useT();
  if (!ctx || ctx.views.length < 2) return <>{children(d)}</>;
  const cur = ctx.views[ctx.i];
  return (
    <div>
      <div role="tablist" className="scroll-x -mx-4 mb-5 flex gap-2 px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {ctx.views.map((v, k) => {
          const st = d.trip!.stops[k];
          return (
            <button
              key={st.title}
              role="tab"
              aria-selected={k === ctx.i}
              onClick={() => ctx.set(k)}
              className={cx(
                "flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-[16px] font-semibold transition-colors",
                k === ctx.i ? "border-ink bg-ink text-ivory" : "border-line bg-white text-ink-2 hover:border-ink-3",
              )}
            >
              <span className="num grid size-6 place-items-center rounded-full bg-current/15 text-[14px]">{k + 1}</span>
              {st.snap.cc ? flag(st.snap.cc) : ""} {st.snap.name[lang]}
              <span className="text-[14.5px] font-medium opacity-70">· {st.nights} {lang === "fr" ? "nuits" : "nights"}</span>
            </button>
          );
        })}
      </div>
      <StopLeg.Provider value={{ offset: d.trip!.stops.slice(0, ctx.i).reduce((a, x) => a + x.nights, 0), nights: d.trip!.stops[ctx.i].nights }}>
        <div key={ctx.i}>{children(cur)}</div>
      </StopLeg.Provider>
    </div>
  );
}
