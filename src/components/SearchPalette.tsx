"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ALL } from "@/data/destinations";
import { GUIDES } from "@/data/guides";
import { haystack, norm, tagline, dname } from "@/lib/logic";
import { useT } from "@/lib/i18n";
import { useStore } from "@/lib/store";
import { Icon, type IconName } from "./Icon";
import { Modal, SearchInput, cx } from "./ui";
import { flag } from "@/lib/countries";

interface Hit {
  id: string;
  group: string;
  icon: IconName | null;
  emoji?: string;
  title: string;
  sub?: string;
  href: string;
}

/** Ctrl K: one box for destinations, guides, pages and actions. */
export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { tr, L, lang } = useT();
  const { s } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQ("");
      setI(0);
    }
  }, [open]);

  const pages: Hit[] = useMemo(
    () => [
      { id: "p-home", group: tr("Pages", "Pages"), icon: "home", title: tr("Home", "Accueil"), href: "/" },
      { id: "p-disc", group: tr("Pages", "Pages"), icon: "compass", title: tr("Discover all destinations", "Découvrir toutes les destinations"), href: "/discover" },
      { id: "p-map", group: tr("Pages", "Pages"), icon: "map", title: tr("World map", "Carte du monde"), href: "/discover?view=map" },
      { id: "p-short", group: tr("Pages", "Pages"), icon: "heart", title: tr("Our shortlist", "Notre sélection"), href: "/shortlist" },
      { id: "p-rank", group: tr("Pages", "Pages"), icon: "list", title: tr("Rank our favourites", "Classer nos favoris"), href: "/shortlist?tab=rank" },
      { id: "p-board", group: tr("Pages", "Pages"), icon: "board", title: tr("Planner board", "Tableau du planner"), href: "/board" },
      { id: "p-sources", group: tr("Pages", "Pages"), icon: "shield", title: tr("Sources and method", "Sources et méthode"), href: "/sources" },
      { id: "p-notes", group: tr("Pages", "Pages"), icon: "edit", title: tr("Notes wall", "Mur de notes"), href: "/board?view=notes" },
      { id: "p-cal", group: tr("Pages", "Pages"), icon: "calendar", title: tr("Calendar", "Calendrier"), href: "/board?view=calendar" },
      { id: "p-compare", group: tr("Pages", "Pages"), icon: "layers", title: tr("Compare side by side", "Comparer côte à côte"), href: "/shortlist?tab=compare" },
      { id: "p-plan", group: tr("Pages", "Pages"), icon: "suitcase", title: tr("Trip bookings", "Réservations du voyage"), href: "/plan" },
      { id: "p-itin", group: tr("Pages", "Pages"), icon: "calendar", title: tr("Day by day", "Jour par jour"), href: "/plan?tab=itinerary" },
      { id: "p-budget", group: tr("Pages", "Pages"), icon: "wallet", title: tr("Budget", "Budget"), href: "/plan?tab=budget" },
      { id: "p-docs", group: tr("Pages", "Pages"), icon: "passport", title: tr("Documents and visas", "Documents et visas"), href: "/plan?tab=documents" },
      { id: "p-pack", group: tr("Pages", "Pages"), icon: "suitcase", title: tr("Packing list", "Liste de valise"), href: "/plan?tab=packing" },
      { id: "p-acc", group: tr("Pages", "Pages"), icon: "settings", title: tr("Account center", "Centre du compte"), href: "/account" },
    ],
    [tr],
  );

  const hits = useMemo(() => {
    const n = norm(q.trim());
    const words = n.split(/\s+/).filter(Boolean);
    const dest: Hit[] = (words.length ? ALL.filter((d) => words.every((w) => haystack(d).includes(w))) : ALL.filter((d) => s.shortlist.includes(d.id) || d.tier === "flagship").slice(0, 6))
      .slice(0, 8)
      .map((d) => ({ id: d.id, group: tr("Destinations", "Destinations"), icon: null, emoji: flag(d.countryCode), title: dname(d, lang), sub: tagline(d, lang), href: `/destinations/${d.id}` }));
    const guides: Hit[] = GUIDES.filter((g) => !words.length || words.every((w) => norm(`${g.title.en} ${g.title.fr} ${g.summary.en} ${g.summary.fr}`).includes(w)))
      .slice(0, words.length ? 5 : 3)
      .map((g) => ({ id: "g-" + g.id, group: tr("Guides", "Guides"), icon: g.icon, title: L(g.title), sub: L(g.summary), href: `/guides/${g.id}` }));
    const pg = pages.filter((p) => !words.length || words.every((w) => norm(p.title).includes(w)));
    const cards: Hit[] = words.length
      ? s.boards
          .filter((b) => !b.deleted)
          .flatMap((b) => b.cards.filter((c) => !c.deleted && words.every((w) => norm(`${c.title} ${c.desc ?? ""}`).includes(w))).map((c) => ({ b, c })))
          .slice(0, 6)
          .map(({ b, c }) => ({ id: "c-" + c.id, group: tr("Planner", "Planner"), icon: "board" as const, title: c.title, sub: `${b.emoji} ${b.name}`, href: `/board?b=${b.id}` }))
      : [];
    const notes: Hit[] = words.length
      ? s.memos
          .filter((m) => !m.deleted && words.every((w) => norm(m.text).includes(w)))
          .slice(0, 4)
          .map((m) => ({ id: "m-" + m.id, group: tr("Notes", "Notes"), icon: "edit" as const, title: m.text.split("\n")[0].slice(0, 80), href: "/board?view=notes" }))
      : [];
    return [...cards, ...notes, ...dest, ...guides, ...pg];
  }, [q, s.shortlist, s.boards, s.memos, lang, tr, L, pages]);

  useEffect(() => setI(0), [q]);
  useEffect(() => {
    list.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" });
  }, [i]);

  const go = (h: Hit) => {
    onClose();
    router.push(h.href);
  };

  let lastGroup = "";
  return (
    <Modal open={open} onClose={onClose} bare size="md">
      <div className="p-3">
        <SearchInput
          autoFocus
          value={q}
          onChange={setQ}
          placeholder={tr("Search places, guides, pages…", "Destinations, guides, pages…")}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setI((x) => Math.min(hits.length - 1, x + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setI((x) => Math.max(0, x - 1));
            } else if (e.key === "Enter" && hits[i]) go(hits[i]);
          }}
        />
      </div>
      <div ref={list} className="max-h-[60svh] overflow-y-auto px-2 pb-2" role="listbox">
        {!hits.length && (
          <p className="px-4 py-10 text-center text-[14px] text-ink-3">
            {tr(`Nothing for “${q}”. Try a country, a mood or an activity.`, `Rien pour « ${q} ». Essayez un pays, une envie ou une activité.`)}
          </p>
        )}
        {hits.map((h, idx) => {
          const head = h.group !== lastGroup ? h.group : null;
          lastGroup = h.group;
          return (
            <div key={h.id}>
              {head && <p className="eyebrow px-3 pt-3 pb-1.5">{head}</p>}
              <button
                data-i={idx}
                role="option"
                aria-selected={i === idx}
                onMouseMove={() => setI(idx)}
                onClick={() => go(h)}
                className={cx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors", i === idx && "bg-linen")}
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[17px] text-ink-2 shadow-[var(--shadow-1)]">
                  {h.icon ? <Icon name={h.icon} size={16} /> : h.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-medium">{h.title}</span>
                  {h.sub && <span className="block truncate text-[12.5px] text-ink-3">{h.sub}</span>}
                </span>
                {i === idx && <Icon name="arrowRight" size={16} className="text-ink-3" />}
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[11.5px] text-ink-3">
        <span>↑ ↓ {tr("to move", "pour naviguer")}</span>
        <span>↵ {tr("to open", "pour ouvrir")}</span>
        <span>Esc {tr("to close", "pour fermer")}</span>
      </div>
    </Modal>
  );
}
