"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useStore, type Who } from "@/lib/store";
import { eur, MONTHS_LONG } from "@/lib/logic";
import { Avatar, Segmented, Sheet, Toasts } from "./ui";
import { Sprig } from "./Botanical";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/explore", label: "Explore" },
  { href: "/seasons", label: "When" },
  { href: "/budget", label: "Budget" },
  { href: "/visas", label: "Visas" },
  { href: "/quiz", label: "Quiz" },
  { href: "/shortlist", label: "Shortlist" },
];

const MOBILE = [
  { href: "/", label: "Home", d: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/explore", label: "Explore", d: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM21 21l-4.5-4.5" },
  { href: "/seasons", label: "When", d: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/shortlist", label: "Shortlist", d: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" },
  { href: "/profile", label: "Us", d: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15.5c.6-.3 1.3-.5 2-.5 3 0 6 2 6 5" },
];

function pageKey(path: string) {
  return path.split("/")[1] || "home";
}

export function ProfileSwitch() {
  const { state, set, toast } = useStore();
  const [roar, setRoar] = useState(0);
  const flip = (w: Who) => {
    if (w === state.active) return;
    set((s) => ({ ...s, active: w }));
    if (w === "sarah") {
      setRoar((r) => r + 1);
      toast("ROAR. Bridezilla is in charge.");
    } else toast("Cédric has the controls. Supervised, probably.");
  };
  return (
    <div className="flex items-center gap-1 rounded-full border border-sage-200 bg-white p-1" role="radiogroup" aria-label="Who is planning">
      {(["sarah", "cedric"] as Who[]).map((w) => (
        <button
          key={w}
          role="radio"
          aria-checked={state.active === w}
          onClick={() => flip(w)}
          className={`flex items-center gap-2 whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-sm transition ${
            state.active === w ? (w === "sarah" ? "bg-terra-50 text-terra-700" : "bg-sage-50 text-sage-800") : "text-muted hover:bg-sage-50"
          }`}
        >
          <span key={w === "sarah" ? roar : 0} className={w === "sarah" && roar ? "animate-roar" : ""}>
            <Avatar who={w} small />
          </span>
          <span className="hidden sm:inline">{state.profiles[w].name}</span>
        </button>
      ))}
    </div>
  );
}

export function TripEditor() {
  const { state, set } = useStore();
  const t = state.trip;
  const update = (patch: Partial<typeof t>) => set((s) => ({ ...s, trip: { ...s.trip, ...patch } }));
  return (
    <div className="space-y-5">
      <label className="block">
        <span className="label">Total budget for the trip</span>
        <div className="mt-2 flex items-center gap-3">
          <input
            type="range" min={1500} max={30000} step={500}
            value={t.budget ?? 6000}
            onChange={(e) => update({ budget: Number(e.target.value) })}
            className="w-full"
          />
          <span className="tabular w-24 text-right font-medium">{t.budget ? eur(t.budget) : "Not set"}</span>
        </div>
        {t.budget != null && <button className="mt-1 text-xs text-muted underline" onClick={() => update({ budget: null })}>Clear budget</button>}
      </label>
      <label className="block">
        <span className="label">Departure date</span>
        <input type="date" className="field mt-2" value={t.startDate ?? ""} min="2026-12-01"
          onChange={(e) => update({ startDate: e.target.value || null })} />
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="chip" onClick={() => update({ startDate: "2027-07-19" })}>Right after the wedding</button>
          <button className="chip" onClick={() => update({ startDate: "2027-09-13" })}>September, after the rush</button>
          {t.startDate && <button className="chip" onClick={() => update({ startDate: null })}>Clear</button>}
        </div>
      </label>
      <label className="block">
        <span className="label">Nights away</span>
        <div className="mt-2 flex items-center gap-3">
          <input type="range" min={3} max={28} value={t.nights ?? 10} onChange={(e) => update({ nights: Number(e.target.value) })} className="w-full" />
          <span className="tabular w-24 text-right font-medium">{t.nights ? `${t.nights} nights` : "Not set"}</span>
        </div>
      </label>
      <div>
        <span className="label">Comfort level</span>
        <div className="mt-2">
          <Segmented
            label="Comfort level"
            value={t.level}
            onChange={(v) => update({ level: v })}
            options={[{ value: "budget", label: "Savvy" }, { value: "mid", label: "Comfy" }, { value: "luxury", label: "Treat ourselves" }]}
          />
        </div>
      </div>
      <p className="text-sm text-muted">Passports live on each profile. <Link href="/profile" className="text-sage-700 underline">Edit profiles</Link></p>
    </div>
  );
}

function TripBar() {
  const path = usePathname();
  const key = pageKey(path);
  const { state, set } = useStore();
  const [open, setOpen] = useState(false);
  const t = state.trip;
  const off = !!state.chipsOff[key];
  const passports = Array.from(new Set([...state.profiles.sarah.passports, ...state.profiles.cedric.passports]));
  const chips = [
    t.budget != null && eur(t.budget),
    t.startDate && `${Number(t.startDate.slice(8))} ${MONTHS_LONG[Number(t.startDate.slice(5, 7)) - 1]} ${t.startDate.slice(0, 4)}`,
    t.nights && `${t.nights} nights`,
    passports.length > 0 && `${passports.join(", ")} passport${passports.length > 1 ? "s" : ""}`,
  ].filter(Boolean) as string[];
  if (key === "profile") return null;
  return (
    <div className="border-b border-sage-100 bg-white/60 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-2 text-sm">
        <span className="label mr-1">Our trip</span>
        {chips.length === 0 ? (
          <button className="chip" onClick={() => setOpen(true)}>+ Add budget, dates, nights</button>
        ) : (
          chips.map((c) => (
            <button key={c} onClick={() => setOpen(true)} className={`chip ${off ? "opacity-50 line-through" : ""}`}>{c}</button>
          ))
        )}
        {chips.length > 0 && (
          <label className="ml-auto flex items-center gap-2 text-muted">
            <span className="whitespace-nowrap">Use on this page</span>
            <button
              role="switch"
              aria-checked={!off}
              onClick={() => set((s) => ({ ...s, chipsOff: { ...s.chipsOff, [key]: !off } }))}
              className={`relative h-6 w-11 rounded-full transition ${off ? "bg-sage-200" : "bg-sage-600"}`}
            >
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${off ? "left-0.5" : "left-[22px]"}`} />
            </button>
          </label>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Our trip">
        <TripEditor />
      </Sheet>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { state } = useStore();
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-sage-100 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link href="/" className="group flex items-center gap-2">
            <Sprig className="hidden w-12 text-sage-500 transition group-hover:rotate-[-6deg] sm:block" />
            <span className="leading-none">
              <span className="script block text-2xl text-terra-500">Sarah & Cédric</span>
              <span className="label block text-[0.6rem]">Honeymoon HQ</span>
            </span>
          </Link>
          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 lg:flex">
            {NAV.map((n) => {
              const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${on ? "bg-sage-100 text-sage-800" : "text-muted hover:text-sage-800"}`}>
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/profile" className="hidden text-sm text-muted hover:text-sage-800 md:block">
              {state.profiles[state.active].title}
            </Link>
            <ProfileSwitch />
          </div>
        </div>
        <TripBar />
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 md:pb-16">{children}</main>
      <footer className="mx-auto hidden max-w-6xl px-4 pb-10 text-xs text-muted md:block">
        <div className="flex items-center gap-3 border-t border-sage-100 pt-6">
          <Sprig className="w-16 text-sage-400" />
          <p>
            Made with love by Marc. Live data from Open-Meteo, Wikivoyage, Wikipedia, OpenStreetMap, the European Central Bank and the Passport Index dataset.
            Prices are estimates; always check before booking.
          </p>
        </div>
      </footer>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-sage-100 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {MOBILE.map((n) => {
            const on = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <li key={n.href}>
                <Link href={n.href} aria-current={on ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[0.7rem] ${on ? "text-terra-600" : "text-muted"}`}>
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={n.d} /></svg>
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <Toasts />
    </>
  );
}
