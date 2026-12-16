"use client";

import Link from "next/link";
import { LIVE, fmtDate } from "@/lib/live";
import { useT } from "@/lib/i18n";
import { cx } from "@/components/ui";

type Key = "climate" | "prices" | "visa" | "map" | "photos";

/** One quiet line under a tool: which live source feeds it and when it was last refreshed. */
export function SourceTag({ k, className, dark }: { k: Key | Key[]; className?: string; dark?: boolean }) {
  const { lang } = useT();
  const m = LIVE.meta;
  const one = (x: Key) => {
    switch (x) {
      case "climate":
        return { who: `NASA POWER${LIVE.climatePeriod ? ` ${LIVE.climatePeriod}` : ""} + Open-Meteo`, at: m.climate?.at };
      case "prices":
        return { who: "World Bank", at: m.prices?.at };
      case "visa":
        return { who: "Passport Index", at: LIVE.visaDate ?? m.visa?.at };
      case "map":
        return { who: "OpenStreetMap", at: null };
      case "photos":
        return { who: "Wikimedia Commons", at: m.heroes?.at ?? m.photos?.at };
    }
  };
  const list = (Array.isArray(k) ? k : [k]).map(one);
  const at = list.map((x) => x.at).filter(Boolean).sort().pop();
  return (
    <Link href="/sources" className={cx("inline-flex items-center gap-1.5 text-[13px] hover:underline", dark ? "text-white/60" : "text-ink-3", className)}>
      <span className="size-1.5 shrink-0 rounded-full bg-sage-500" />
      {list.map((x) => x.who).join(" · ")}
      {at ? ` · ${fmtDate(at, lang)}` : ""}
    </Link>
  );
}
