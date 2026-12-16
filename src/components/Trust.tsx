"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n";
import { SOURCES, type SourceId } from "@/lib/live";
import type { ScorePart } from "@/lib/logic";
import { cx } from "./ui";

/** Small "where this comes from" line under a data block. */
export function SourceLine({ ids, note, className }: { ids: SourceId[]; note?: ReactNode; className?: string }) {
  const { tr } = useT();
  return (
    <div className={cx("flex flex-wrap items-center gap-1.5 rounded-[12px] border border-dashed border-line px-3 py-2 text-[13.5px] text-ink-3", className)}>
      <span className="font-semibold text-ink-2">{tr("Where this comes from", "D'où ça vient")}</span>
      {ids.map((id) => {
        const src = SOURCES[id];
        const ext = !src.url.startsWith("/");
        const host = ext ? new URL(src.url).hostname : null;
        return (
          <a key={id} href={src.url} target={ext ? "_blank" : undefined} rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 font-medium text-ink-2 shadow-[0_0_0_1px_var(--color-line)] hover:text-sage-700">
            {host ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`https://www.google.com/s2/favicons?domain=${host}&sz=32`} alt="" className="size-3.5 rounded-sm" loading="lazy" />
            ) : (
              <span className="size-2 rounded-full bg-sage-500" />
            )}
            {src.name}
            {ext && <span aria-hidden className="text-ink-4">↗</span>}
          </a>
        );
      })}
      {note && <span className="min-w-0">· {note}</span>}
      <a href="/sources" className="ml-auto font-semibold text-sage-700 hover:underline">{tr("How we check →", "Notre méthode →")}</a>
    </div>
  );
}

const SOURCE_SHORT: Partial<Record<SourceId, string>> = { nasa: "NASA", editorial: "HQ" };

/**
 * The score, as a button that opens every factor behind it.
 * Positive factors in sage, negative in clay, each with its source.
 * The panel is portalled so cards with overflow hidden don't clip it.
 */
export function ScoreWhy({ score, parts, align = "start", className, compact }: { score: number; parts: ScorePart[]; align?: "start" | "end"; className?: string; compact?: boolean }) {
  const { tr, lang } = useT();
  const router = useRouter();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const id = useId();
  const W = 320;
  const close = () => setPos(null);
  const open = () => {
    const r = btn.current!.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - W - 8, align === "end" ? r.right - W : r.left));
    const below = r.bottom + 8;
    const top = below + 360 > window.innerHeight && r.top > 380 ? Math.max(8, r.top - 8 - Math.min(360, 60 + parts.length * 34)) : below;
    setPos({ top, left });
  };
  useEffect(() => {
    if (!pos) return;
    const out = (e: PointerEvent) => !panel.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [pos]);
  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-expanded={!!pos}
        aria-controls={id}
        aria-label={tr(`Score ${score}%: see why`, `Score ${score} % : voir pourquoi`)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pos) close();
          else open();
        }}
        className={cx("num inline-flex items-center gap-1 rounded-full font-semibold transition-colors", compact ? "px-2 py-0.5 text-[13.5px]" : "px-2.5 py-1 text-[14.5px]", score >= 75 ? "bg-sage-100 text-sage-800 hover:bg-sage-200" : score >= 50 ? "bg-linen text-ink-2 hover:bg-sand" : "bg-clay-50 text-clay-700 hover:bg-clay-100", className)}
      >
        {score}%<span className="font-normal opacity-70">{tr("· why?", "· pourquoi ?")}</span>
      </button>
      {pos &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="dialog"
            aria-label={tr("Why this score", "Pourquoi ce score")}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[80] rounded-[var(--radius-md)] bg-white p-2 shadow-[var(--shadow-3)]"
            style={{ top: pos.top, left: pos.left, width: W, animation: "pop-menu 200ms var(--ease-out) both" }}
          >
            <p className="px-2 pt-1 pb-2 text-[14.5px] font-semibold">{tr(`How we got ${score}%`, `Comment on arrive à ${score} %`)}</p>
            <ul className="max-h-[260px] space-y-0.5 overflow-y-auto">
              {parts.map((p, i) => (
                <li key={i} className="flex items-start gap-2 rounded-md px-2 py-1 text-[14px] leading-snug">
                  <span className={cx("num w-9 shrink-0 text-right font-semibold", i === 0 ? "text-ink-3" : p.pts > 0 ? "text-sage-700" : "text-clay-600")}>
                    {i === 0 ? p.pts : p.pts > 0 ? `+${p.pts}` : p.pts}
                  </span>
                  <span className="min-w-0 flex-1 text-ink-2">{p.label[lang]}</span>
                  <span className="shrink-0 rounded bg-linen px-1 text-[12.5px] text-ink-3">{SOURCE_SHORT[p.source] ?? p.source}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 border-t border-line px-2 pt-2 text-[13px] text-ink-3">
              {tr("Capped between 0 and 100. Visas never lower a score.", "Plafonné entre 0 et 100. Les visas ne baissent jamais un score.")}{" "}
              <button type="button" onClick={() => router.push("/sources#method")} className="font-medium text-sage-700 underline">{tr("Method", "Méthode")}</button>
            </p>
            <style>{`@keyframes pop-menu{from{opacity:0;transform:scale(.96) translateY(-4px)}to{opacity:1;transform:none}}`}</style>
          </div>,
          document.body,
        )}
    </>
  );
}
