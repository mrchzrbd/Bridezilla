"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore, type SavedItem, type Who } from "@/lib/store";
import { useFetch } from "@/lib/useFetch";
import { Sprig } from "./Botanical";

/* ---------- Heart (icon swap + pop) ---------- */
export function Heart({ id, item, size = "md" }: { id: string; item: SavedItem; size?: "sm" | "md" }) {
  const { isHearted, toggleHeart, toast, state } = useStore();
  const on = isHearted(id, state.active);
  const other = isHearted(id, state.active === "sarah" ? "cedric" : "sarah");
  const [bump, setBump] = useState(0);
  const dim = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${item.label} from hearts` : `Heart ${item.label}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const nowOn = toggleHeart(id, item);
        setBump((b) => b + 1);
        if (nowOn && other) toast(`It's a match! You both love ${item.label}.`);
        else if (nowOn) toast(state.active === "sarah" ? "Bridezilla has spoken. Saved." : "Saved. Bold move, Cédric.");
      }}
      className={`${dim} grid place-items-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:scale-105`}
    >
      <svg key={bump} viewBox="0 0 24 24" className={`h-5 w-5 ${bump ? "animate-pop" : ""}`} aria-hidden="true">
        <path
          d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"
          fill={on ? "var(--color-terra-400)" : "none"}
          stroke={on ? "var(--color-terra-500)" : "var(--color-sage-700)"}
          strokeWidth="1.7"
        />
      </svg>
    </button>
  );
}

/* ---------- Avatars of who hearted it ---------- */
export function WhoLoves({ id }: { id: string }) {
  const { state } = useStore();
  const h = state.hearts[id];
  if (!h || (!h.sarah && !h.cedric)) return null;
  return (
    <div className="flex -space-x-2" title="Hearted by">
      {(["sarah", "cedric"] as Who[]).filter((w) => h[w]).map((w) => (
        <Avatar key={w} who={w} small />
      ))}
    </div>
  );
}

export function Avatar({ who, small = false }: { who: Who; small?: boolean }) {
  const { state } = useStore();
  const p = state.profiles[who];
  return (
    <span
      className={`${small ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm"} grid place-items-center rounded-full border-2 border-white font-semibold text-white transition hover:-translate-y-0.5 ${
        who === "sarah" ? "bg-terra-400" : "bg-sage-500"
      }`}
      title={`${p.name}, ${p.title}`}
    >
      {p.name.slice(0, 1)}
    </span>
  );
}

/* ---------- Photo with skeleton ---------- */
export function Photo({ title, alt, className = "" }: { title: string; alt: string; className?: string }) {
  const { data, loading } = useFetch<{ src: string | null }>(`/api/photo?title=${encodeURIComponent(title)}`);
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={`relative overflow-hidden bg-sage-100 ${className}`}>
      {(loading || !loaded) && <div className="skeleton absolute inset-0" />}
      {data?.src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={data.src}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          className={`h-full w-full object-cover transition duration-700 ${loaded ? "opacity-100" : "opacity-0"}`}
        />
      ) : (
        !loading && (
          <div className="absolute inset-0 grid place-items-center grain-gradient text-sage-400">
            <Sprig className="w-32" />
          </div>
        )
      )}
    </div>
  );
}

/* ---------- Segmented control ---------- */
export function Segmented<T extends string>({
  value, options, onChange, label,
}: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap rounded-full border border-sage-200 bg-white p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm transition ${
            value === o.value ? "bg-sage-600 text-white shadow-sm" : "text-sage-800 hover:bg-sage-50"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Tooltip for jargon ---------- */
export function Tip({ children, tip }: { children: React.ReactNode; tip: string }) {
  return (
    <span className="group relative inline-flex cursor-help items-center gap-1 underline decoration-sage-300 decoration-dotted underline-offset-4" tabIndex={0}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-60 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-xs leading-relaxed text-white opacity-0 shadow-lg transition group-hover:opacity-100 group-focus:opacity-100"
      >
        {tip}
      </span>
    </span>
  );
}

/* ---------- Breadcrumbs ---------- */
export function Crumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((c, i) => (
          <li key={c.label} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true" className="text-sage-400">›</span>}
            {c.href ? <Link href={c.href} className="hover:text-sage-700 hover:underline">{c.label}</Link> : <span aria-current="page" className="text-ink">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ---------- Empty state ---------- */
export function Empty({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Sprig className="w-40 text-sage-400" />
      <h3 className="script text-3xl text-terra-500">{title}</h3>
      <p className="max-w-md text-muted">{body}</p>
      {action}
    </div>
  );
}

/* ---------- Bottom sheet (mobile) / side panel ---------- */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <button aria-label="Close" className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="animate-rise absolute inset-x-0 bottom-0 max-h-[85svh] overflow-y-auto rounded-t-3xl bg-paper p-5 shadow-2xl md:inset-x-auto md:right-4 md:bottom-4 md:top-4 md:max-h-none md:w-[420px] md:rounded-3xl"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-sage-200 md:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="script text-3xl text-terra-500">{title}</h2>
          <button className="btn btn-ghost px-3 py-1.5 text-sm" onClick={onClose}>Done</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-3">
      <button aria-label="Close" className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`animate-rise relative max-h-[90svh] w-full overflow-y-auto rounded-3xl bg-paper p-5 shadow-2xl ${wide ? "max-w-5xl" : "max-w-lg"}`}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="script text-3xl text-terra-500">{title}</h2>
          <button className="btn btn-ghost px-3 py-1.5 text-sm" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- Toasts ---------- */
export function Toasts() {
  const { toasts } = useStore();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6">
      {toasts.map((t) => (
        <div key={t.id} className="animate-rise rounded-full bg-ink px-4 py-2.5 text-sm text-white shadow-lg">
          {t.msg}
        </div>
      ))}
    </div>
  );
}

/* ---------- Confetti burst ---------- */
export function Confetti({ fire }: { fire: number }) {
  const [pieces, setPieces] = useState<{ id: number; left: number; dx: number; color: string; delay: number; dur: number }[]>([]);
  useEffect(() => {
    if (!fire) return;
    const colors = ["#ec8c56", "#859e54", "#f6c6a6", "#b5c695", "#fbe3d3", "#d9733c"];
    const p = Array.from({ length: 90 }, (_, i) => ({
      id: fire * 1000 + i,
      left: Math.random() * 100,
      dx: (Math.random() - 0.5) * 200,
      color: colors[i % colors.length],
      delay: Math.random() * 0.4,
      dur: 2.2 + Math.random() * 1.6,
    }));
    setPieces(p);
    const t = setTimeout(() => setPieces([]), 4200);
    return () => clearTimeout(t);
  }, [fire]);
  if (!pieces.length) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animation: `confetti-fall ${p.dur}s cubic-bezier(0.2,0.6,0.4,1) ${p.delay}s forwards`,
            ["--dx" as string]: `${p.dx}px`,
          }}
          className="absolute top-0 h-3 w-2 rounded-sm"
        />
      ))}
    </div>
  );
}

/* ---------- Number that pops when it changes ---------- */
export function PopNumber({ value, format = (n: number) => String(n) }: { value: number; format?: (n: number) => string }) {
  return (
    <span key={value} className="tabular inline-block animate-pop">
      {format(value)}
    </span>
  );
}

/* ---------- 3D tilt wrapper ---------- */
export function Tilt({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        ref.current.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg) translateY(-2px)`;
      }}
      onPointerLeave={() => ref.current && (ref.current.style.transform = "")}
    >
      {children}
    </div>
  );
}

/* ---------- Section title ---------- */
export function Title({ kicker, children, sub }: { kicker?: string; children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <header className="mb-6">
      {kicker && <p className="label mb-1">{kicker}</p>}
      <h1 className="script text-5xl leading-tight text-terra-500 md:text-6xl">{children}</h1>
      {sub && <p className="mt-2 max-w-2xl text-muted">{sub}</p>}
    </header>
  );
}

export function SourceNote({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-xs text-muted">{children}</p>;
}
