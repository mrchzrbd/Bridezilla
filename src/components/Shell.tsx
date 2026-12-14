"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { usePlanner } from "@/app/board/usePlanner";
import { HONEYMOON_BOARD_ID } from "@/lib/boards";
import { Icon, type IconName } from "./Icon";
import { Avatar, Modal, Popover, MenuItem, Sheet, Toasts, cx, Segmented } from "./ui";
import { Welcome } from "./Welcome";
import { SearchPalette } from "./SearchPalette";
import { REGIONS, VIBES, VIBE_FR, VIBE_LABELS, REGION_FR } from "@/data/types";
import { MONTHS_LONG } from "@/lib/i18n";
import { currentStage, STAGE_LABEL } from "@/lib/model";

const NAV: { href: string; icon: IconName; en: string; fr: string }[] = [
  { href: "/", icon: "home", en: "Home", fr: "Accueil" },
  { href: "/discover", icon: "compass", en: "Explore", fr: "Explorer" },
  { href: "/shortlist", icon: "heart", en: "Together", fr: "À deux" },
  { href: "/board", icon: "board", en: "Planner", fr: "Planner" },
  { href: "/plan", icon: "suitcase", en: "Trip", fr: "Voyage" },
];

function active(path: string, href: string) {
  return href === "/" ? path === "/" : path.startsWith(href) || (href === "/discover" && path.startsWith("/destinations"));
}

export function Shell({ children }: { children: ReactNode }) {
  const { ready, s, local, sync, me } = useStore();
  const { createBoard } = usePlanner();
  // Seed the honeymoon board once the shared space has loaded (fixed id, so two phones never make two).
  useEffect(() => {
    if (!ready || !me || sync === "loading" || !s.reviewedAt) return;
    if (!s.boards.some((b) => b.id === HONEYMOON_BOARD_ID)) createBoard("honeymoon", HONEYMOON_BOARD_ID);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, me?.id, sync, s.reviewedAt, s.boards.length]);
  const path = usePathname();
  const [search, setSearch] = useState(false);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch((v) => !v);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  if (!ready) return <div className="min-h-svh bg-ivory" />;
  if (path === "/wrap") return <main className="min-h-svh px-4">{children}</main>;
  if (!s.giftOpenedAt || !local.me || !s.reviewedAt) return (
    <>
      <Welcome />
      <Toasts />
    </>
  );

  return (
    <div className="min-h-svh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-ivory">
        Skip to content
      </a>
      <TopBar path={path} onSearch={() => setSearch(true)} />
      <main id="main" className={path.startsWith("/board") ? "w-full pb-20 md:pb-0" : "mx-auto w-full max-w-[1240px] px-4 pt-4 pb-28 md:px-8 md:pt-8 md:pb-20"}>
        {children}
      </main>
      <BottomTabs path={path} />
      <SearchPalette open={search} onClose={() => setSearch(false)} />
      <Toasts />
    </div>
  );
}

function TopBar({ path, onSearch }: { path: string; onSearch: () => void }) {
  const { tr } = useT();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 8);
    h();
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  }, []);
  return (
    <header className={cx("sticky top-0 z-30 transition-[background-color,box-shadow] duration-300", scrolled ? "bg-ivory/85 shadow-[0_1px_0_var(--color-line)] backdrop-blur-xl" : "bg-transparent")}>
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-2 px-4 md:px-8">
        <button className="icon-btn -ml-2 md:hidden" onClick={() => setMenu(true)} aria-label={tr("Menu", "Menu")}>
          <Icon name="menu" />
        </button>
        <Link href="/" className="mr-4 flex items-center gap-2" aria-label="Honeymoon HQ">
          <Logo />
          <span className="display text-[19px] tracking-tight">
            Honeymoon <span className="italic text-clay-500">HQ</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-0.5 md:flex" aria-label={tr("Main", "Principal")}>
          {NAV.map((n) =>
            n.href === "/discover" ? (
              <DiscoverMega key={n.href} on={active(path, n.href)} />
            ) : (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active(path, n.href) ? "page" : undefined}
                className={cx(
                  "relative rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors",
                  active(path, n.href) ? "bg-white text-ink shadow-[var(--shadow-1)]" : "text-ink-2 hover:text-ink",
                )}
              >
                {tr(n.en, n.fr)}
                {n.href === "/shortlist" && <MatchCount />}
              </Link>
            ),
          )}
        </nav>
        <div className="flex-1" />
        <button
          onClick={onSearch}
          className="hidden h-10 items-center gap-2 rounded-full bg-white pr-2 pl-3.5 text-[13.5px] text-ink-3 shadow-[var(--shadow-1)] transition-shadow hover:shadow-[var(--shadow-2)] lg:flex"
        >
          <Icon name="search" size={16} />
          <span className="pr-6">{tr("Search everything", "Tout rechercher")}</span>
          <kbd className="rounded-md bg-linen px-1.5 py-0.5 font-sans text-[12px] font-semibold text-ink-3">Ctrl K</kbd>
        </button>
        <button className="icon-btn lg:hidden" onClick={onSearch} aria-label={tr("Search", "Rechercher")}>
          <Icon name="search" />
        </button>
        <AccountMenu />
      </div>
      <MobileMenu open={menu} onClose={() => setMenu(false)} path={path} />
    </header>
  );
}

/** Matches (both hearted) are the number that matters to a couple. */
function MatchCount() {
  const { s } = useStore();
  const n = Object.values(s.hearts).filter((w) => w.length >= 2).length;
  if (!n) return null;
  return <span key={n} className="num ml-1.5 inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-clay-500 px-1 text-[11.5px] font-bold text-white" style={{ animation: "pop 400ms var(--ease-spring) both" }}>{n}</span>;
}

/** Mega menu: every way into the catalogue, one hover away. */
function DiscoverMega({ on }: { on: boolean }) {
  const { tr, lang } = useT();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), 120);
  };
  const hide = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 160);
  };
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <div className="relative" onPointerEnter={show} onPointerLeave={hide}>
      <Link
        href="/discover"
        aria-current={on ? "page" : undefined}
        aria-expanded={open}
        onFocus={show}
        className={cx("flex items-center gap-1 rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors", on ? "bg-white text-ink shadow-[var(--shadow-1)]" : "text-ink-2 hover:text-ink")}
      >
        {tr("Explore", "Explorer")}
        <Icon name="chevronDown" size={14} className={cx("transition-transform duration-200", open && "rotate-180")} />
      </Link>
      {open && (
        <div className="absolute top-full left-0 pt-2" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}>
          <div className="grid w-[760px] grid-cols-[1fr_1fr_1fr_200px] gap-6 rounded-[var(--radius-lg)] bg-white p-6 shadow-[var(--shadow-3)]" style={{ animation: "modal-in 220ms var(--ease-out) both", transformOrigin: "top left" }}>
            <MegaCol title={tr("By mood", "Par envie")}>
              {VIBES.map((v) => (
                <MegaLink key={v} href={`/discover?vibe=${v}`}>{lang === "fr" ? VIBE_FR[v] : VIBE_LABELS[v]}</MegaLink>
              ))}
            </MegaCol>
            <MegaCol title={tr("By region", "Par région")}>
              {REGIONS.map((r) => (
                <MegaLink key={r} href={`/discover?region=${encodeURIComponent(r)}`}>{lang === "fr" ? REGION_FR[r] : r}</MegaLink>
              ))}
            </MegaCol>
            <MegaCol title={tr("By month", "Par mois")}>
              <div className="grid grid-cols-2 gap-x-3">
                {MONTHS_LONG[lang].map((m, i) => (
                  <MegaLink key={m} href={`/discover?month=${i + 1}`}><span className="capitalize">{m}</span></MegaLink>
                ))}
              </div>
            </MegaCol>
            <div className="flex flex-col gap-2">
              <p className="eyebrow mb-1">{tr("Shortcuts", "Raccourcis")}</p>
              <Link href="/discover?view=map" className="rounded-[var(--radius-md)] bg-contour p-3 text-[13.5px] font-semibold transition-shadow hover:shadow-[var(--shadow-2)]">
                <Icon name="map" className="mb-1.5 text-sage-700" />
                {tr("Explore the map", "Explorer la carte")}
              </Link>
              <Link href="/discover?easy=1" className="rounded-[var(--radius-md)] bg-clay-50 p-3 text-[13.5px] font-semibold transition-shadow hover:shadow-[var(--shadow-2)]">
                <Icon name="plane" className="mb-1.5 text-clay-600" />
                {tr("Easy from France", "Facile depuis la France")}
              </Link>
              <Link href="/discover?compare=seasons" className="rounded-[var(--radius-md)] bg-sage-50 p-3 text-[13.5px] font-semibold transition-shadow hover:shadow-[var(--shadow-2)]">
                <Icon name="sun" className="mb-1.5 text-sage-700" />
                {tr("Where's good in July?", "Où partir en juillet ?")}
              </Link>
              <Link href="/guides" className="rounded-[var(--radius-md)] bg-linen p-3 text-[13.5px] font-semibold transition-shadow hover:shadow-[var(--shadow-2)]">
                <Icon name="book" className="mb-1.5 text-ink-2" />
                {tr("Guides: visas, budget, timing", "Guides : visas, budget, calendrier")}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
function MegaCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="eyebrow mb-2">{title}</p>
      <div className="flex flex-col">{children}</div>
    </div>
  );
}
function MegaLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-mx-2 rounded-lg px-2 py-1 text-[13.5px] text-ink-2 transition-colors hover:bg-linen hover:text-ink">
      {children}
    </Link>
  );
}

function AccountMenu() {
  const { s, me, partner, setLocal, sync, lang, setLang } = useStore();
  const { tr, L } = useT();
  const [who, setWho] = useState(false);
  if (!me) return null;
  const syncLabel: Record<string, string> = {
    local: tr("Saved on this device", "Enregistré sur cet appareil"),
    loading: tr("Connecting…", "Connexion…"),
    synced: tr("Synced for both of you", "Synchronisé pour vous deux"),
    saving: tr("Saving…", "Enregistrement…"),
    offline: tr("Offline: will sync later", "Hors ligne : synchro plus tard"),
    error: tr("Sync issue: retrying", "Souci de synchro : nouvel essai"),
  };
  return (
    <>
      <Popover
        align="end"
        width={280}
        label={tr("Account", "Compte")}
        trigger={({ toggle, open, id }) => (
          <button onClick={toggle} aria-expanded={open} aria-controls={id} className="relative ml-1 rounded-full p-0.5 transition-transform active:scale-95" aria-label={tr("Account menu", "Menu du compte")}>
            <Avatar name={me.name} tone={me.id === s.travellers[0]?.id ? "clay" : "sage"} size={34} />
            <span
              className={cx(
                "absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-ivory",
                sync === "synced" ? "bg-sage-500" : sync === "saving" || sync === "loading" ? "bg-ochre" : sync === "local" ? "bg-ink-3" : "bg-brick",
              )}
            />
          </button>
        )}
      >
        {(close) => (
          <div>
            <div className="flex items-center gap-3 px-2.5 pt-2 pb-3">
              <Avatar name={me.name} tone={me.id === s.travellers[0]?.id ? "clay" : "sage"} size={40} />
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold">{me.name}</p>
                <p className="truncate text-[12.5px] text-ink-3">{L(me.nickname)}</p>
              </div>
            </div>
            <div className="mx-2.5 mb-2">
              <Segmented
                size="sm"
                full
                label={tr("Language", "Langue")}
                value={lang}
                onChange={(l) => setLang(l)}
                options={[
                  { value: "fr", label: "Français" },
                  { value: "en", label: "English" },
                ]}
              />
            </div>
            <div className="border-t border-line pt-1.5">
              <MenuItem icon="settings" href="/account" onClick={close}>{tr("Account center", "Centre du compte")}</MenuItem>
              <MenuItem icon="users" href="/account#travellers" onClick={close}>{tr("Traveller profiles", "Profils voyageurs")}</MenuItem>
              <MenuItem icon="book" href="/guides" onClick={close}>{tr("Guides", "Guides")}</MenuItem>
              <MenuItem icon="shield" href="/sources" onClick={close}>{tr("Sources & method", "Sources et méthode")}</MenuItem>
              {partner && (
                <MenuItem icon="undo" onClick={() => { close(); setWho(true); }}>
                  {tr(`Switch to ${partner.name}`, `Passer à ${partner.name}`)}
                </MenuItem>
              )}
            </div>
            <p className="flex items-center gap-2 border-t border-line px-2.5 pt-2.5 pb-1.5 text-[12px] text-ink-3">
              <span className={cx("h-1.5 w-1.5 rounded-full", sync === "synced" ? "bg-sage-500" : sync === "local" ? "bg-ink-3" : "bg-ochre")} />
              {syncLabel[sync]}
            </p>
          </div>
        )}
      </Popover>
      <Modal open={who} onClose={() => setWho(false)} title={tr("Who's planning now?", "Qui organise maintenant ?")} size="sm">
        <div className="grid grid-cols-2 gap-3">
          {s.travellers.map((t, i) => (
            <button
              key={t.id}
              onClick={() => {
                setLocal({ me: t.id });
                setWho(false);
              }}
              className={cx("card card-hover flex flex-col items-center gap-2 p-5 press", me.id === t.id && "ring-2 ring-sage-600")}
            >
              <Avatar name={t.name} tone={i === 0 ? "clay" : "sage"} size={52} />
              <span className="font-semibold">{t.name}</span>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

/** Hamburger drawer on phones: everything that doesn't fit in the tab bar. */
function MobileMenu({ open, onClose, path }: { open: boolean; onClose: () => void; path: string }) {
  const { tr, L } = useT();
  const { s } = useStore();
  const stage = STAGE_LABEL[currentStage(s)];
  const links: { href: string; icon: IconName; label: string }[] = [
    ...NAV.map((n) => ({ href: n.href, icon: n.icon, label: tr(n.en, n.fr) })),
    { href: "/shortlist?tab=swipe", icon: "sparkle", label: tr("Swipe together", "Swiper à deux") },
    { href: "/board?view=notes", icon: "edit", label: tr("Notes", "Notes") },
    { href: "/board?view=calendar", icon: "calendar", label: tr("Calendar", "Calendrier") },
    { href: "/guides", icon: "book", label: tr("Guides", "Guides") },
    { href: "/plan?tab=itinerary", icon: "calendar", label: tr("Day by day", "Jour par jour") },
    { href: "/plan?tab=budget", icon: "wallet", label: tr("Budget", "Budget") },
    { href: "/plan?tab=ready", icon: "passport", label: tr("Papers & packing", "Papiers et valise") },
    { href: "/sources", icon: "shield", label: tr("Sources & method", "Sources et méthode") },
    { href: "/account", icon: "settings", label: tr("Account center", "Centre du compte") },
  ];
  useEffect(onClose, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title="Honeymoon HQ" subtitle={tr(`Where you are: ${L(stage)}`, `Où vous en êtes : ${L(stage)}`)}>
      <nav className="flex flex-col">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className={cx("flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium", active(path, l.href) ? "bg-white shadow-[var(--shadow-1)]" : "hover:bg-linen")}>
            <Icon name={l.icon} className="text-ink-3" />
            {l.label}
          </Link>
        ))}
      </nav>
    </Sheet>
  );
}

function BottomTabs({ path }: { path: string }) {
  const { tr } = useT();
  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/90 backdrop-blur-xl md:hidden" aria-label={tr("Main", "Principal")}>
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {NAV.map((n) => {
          const on = active(path, n.href);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className="flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11.5px] font-medium">
              <span className={cx("grid h-8 w-12 place-items-center rounded-full transition-colors duration-200", on ? "bg-sage-100 text-sage-800" : "text-ink-3")}>
                <Icon name={n.icon} size={20} fill={on && n.icon === "heart" ? "currentColor" : "none"} />
              </span>
              <span className={on ? "text-ink" : "text-ink-3"}>{tr(n.en, n.fr)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <circle cx="16" cy="16" r="15" fill="var(--color-sage-700)" />
      <path d="M7 19c3-1 5.5-4 9-4s6 3 9 4" fill="none" stroke="var(--color-ivory)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="16" cy="11" r="3.2" fill="var(--color-clay-400)" />
      <path d="M8 23c2.5-.8 5-1.2 8-1.2s5.5.4 8 1.2" fill="none" stroke="var(--color-ivory)" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
