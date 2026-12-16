"use client";

import Link from "next/link";
import {
  Children,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./Icon";
import { useStore } from "@/lib/store";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ------------------------------------------------------------------ */
/*  Layering helpers                                                   */
/* ------------------------------------------------------------------ */
function Portal({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.body), []);
  return el ? createPortal(children, el) : null;
}

function useLockScroll(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [on]);
}

function useEscape(on: boolean, fn: () => void) {
  useEffect(() => {
    if (!on) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && fn();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [on, fn]);
}

/** Keeps a closing element mounted long enough to play its exit. */
function usePresence(open: boolean, ms = 220) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
    } else if (mounted) {
      setClosing(true);
      const t = setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, ms);
      return () => clearTimeout(t);
    }
  }, [open, mounted, ms]);
  return { mounted, closing };
}

function useFocusTrap(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !ref.current) return;
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const focusables = () =>
      [...node.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(
        (el) => el.offsetParent !== null,
      );
    (focusables()[0] ?? node).focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const f = focusables();
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
        e.preventDefault();
        f[0].focus();
      }
    };
    node.addEventListener("keydown", onKey);
    return () => {
      node.removeEventListener("keydown", onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open]);
  return ref;
}

export function useMediaQuery(q: string) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(q);
    setM(mq.matches);
    const h = () => setM(mq.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, [q]);
  return m;
}

/* ------------------------------------------------------------------ */
/*  Sheet: bottom sheet on phones, side drawer on larger screens       */
/* ------------------------------------------------------------------ */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const { mounted, closing } = usePresence(open, 260);
  const desktop = useMediaQuery("(min-width: 768px)");
  const trap = useFocusTrap(open);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  useLockScroll(open);
  useEscape(open, onClose);
  if (!mounted) return null;

  const panelStyle: CSSProperties = desktop
    ? { animation: closing ? "drawer-in 240ms var(--ease-in-out) reverse both" : "drawer-in 320ms var(--ease-out) both" }
    : {
        transform: drag ? `translateY(${drag}px)` : undefined,
        animation: closing ? "sheet-up 240ms var(--ease-in-out) reverse both" : "sheet-up 340ms var(--ease-out) both",
      };

  return (
    <Portal>
      <div className="fixed inset-0 z-50" role="presentation">
        <div
          className="absolute inset-0 bg-ink/35 backdrop-blur-[2px]"
          style={{ animation: closing ? "fade 200ms reverse both" : "fade 200ms both" }}
          onClick={onClose}
        />
        <div
          ref={trap}
          role="dialog"
          aria-modal="true"
          aria-label={typeof title === "string" ? title : undefined}
          tabIndex={-1}
          style={panelStyle}
          className={cx(
            "absolute flex flex-col bg-ivory shadow-[var(--shadow-3)] outline-none",
            desktop
              ? cx("inset-y-2 right-2 rounded-[var(--radius-xl)]", wide ? "w-[min(720px,calc(100vw-16px))]" : "w-[min(480px,calc(100vw-16px))]")
              : "inset-x-0 bottom-0 max-h-[92svh] rounded-t-[var(--radius-xl)]",
          )}
        >
          {!desktop && (
            <div
              className="flex cursor-grab justify-center pt-2.5 pb-1 touch-none"
              onPointerDown={(e) => {
                start.current = e.clientY;
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => start.current != null && setDrag(Math.max(0, e.clientY - start.current))}
              onPointerUp={() => {
                if (drag > 110) onClose();
                setDrag(0);
                start.current = null;
              }}
            >
              <span className="h-1.5 w-10 rounded-full bg-ink/15" />
            </div>
          )}
          <header className="flex items-start gap-3 px-5 pt-3 pb-3 md:px-6 md:pt-5">
            <div className="min-w-0 flex-1">
              <h2 className="display text-[22px] leading-tight">{title}</h2>
              {subtitle && <p className="mt-1 text-[15px] text-ink-3">{subtitle}</p>}
            </div>
            <button className="icon-btn -mr-2 -mt-1" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 md:px-6">{children}</div>
          {footer && <footer className="safe-bottom border-t border-line px-5 py-3 md:px-6">{footer}</footer>}
        </div>
      </div>
    </Portal>
  );
}

/* ------------------------------------------------------------------ */
/*  Modal                                                              */
/* ------------------------------------------------------------------ */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  bare,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  bare?: boolean;
}) {
  const { mounted, closing } = usePresence(open, 200);
  const trap = useFocusTrap(open);
  useLockScroll(open);
  useEscape(open, onClose);
  if (!mounted) return null;
  const w = size === "sm" ? "max-w-[420px]" : size === "lg" ? "max-w-[760px]" : "max-w-[560px]";
  return (
    <Portal>
      <div className="fixed inset-0 z-50 grid place-items-center p-3 md:p-6">
        <div className="absolute inset-0 bg-ink/40 backdrop-blur-[3px]" style={{ animation: closing ? "fade 180ms reverse both" : "fade 200ms both" }} onClick={onClose} />
        <div
          ref={trap}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          className={cx("relative max-h-[92svh] w-full overflow-y-auto rounded-[var(--radius-xl)] bg-ivory shadow-[var(--shadow-3)] outline-none", w)}
          style={{ animation: closing ? "modal-in 160ms var(--ease-in-out) reverse both" : "modal-in 260ms var(--ease-out) both" }}
        >
          {bare ? (
            children
          ) : (
            <>
              <header className="flex items-start gap-3 px-6 pt-5">
                <h2 className="display min-w-0 flex-1 text-[22px] leading-tight">{title}</h2>
                <button className="icon-btn -mr-2 -mt-1" onClick={onClose} aria-label="Close">
                  <Icon name="close" />
                </button>
              </header>
              <div className="px-6 pt-3 pb-6">{children}</div>
              {footer && <footer className="flex justify-end gap-2 border-t border-line px-6 py-3">{footer}</footer>}
            </>
          )}
        </div>
      </div>
    </Portal>
  );
}

/** Confirm dialog for anything destructive. */
export function Confirm({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            {cancelLabel}
          </button>
          <button
            className={cx("btn", danger ? "btn-danger" : "btn-primary")}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-[16px] text-ink-2">{body}</div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Popover (dropdown morph from its trigger)                          */
/* ------------------------------------------------------------------ */
export function Popover({
  trigger,
  children,
  align = "start",
  width = 260,
  label,
}: {
  trigger: (p: { open: boolean; toggle: () => void; id: string }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end";
  width?: number;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const { mounted, closing } = usePresence(open, 140);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);
  useEscape(open, close);
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", h);
    return () => document.removeEventListener("pointerdown", h);
  }, [open]);
  return (
    <div ref={ref} className="relative inline-block">
      {trigger({ open, toggle: () => setOpen((o) => !o), id })}
      {mounted && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          className={cx(
            "absolute top-[calc(100%+8px)] z-40 rounded-[var(--radius-md)] bg-white p-1.5 shadow-[var(--shadow-3)]",
            align === "end" ? "right-0 origin-top-right" : "left-0 origin-top-left",
          )}
          style={{
            width,
            animation: closing ? "modal-in 120ms var(--ease-in-out) reverse both" : "pop-menu 200ms var(--ease-out) both",
          }}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
      <style>{`@keyframes pop-menu{from{opacity:0;transform:scale(.92) translateY(-4px);clip-path:inset(0 0 60% 0 round 14px)}to{opacity:1;transform:none;clip-path:inset(0 0 0 0 round 14px)}}`}</style>
    </div>
  );
}

export function MenuItem({ icon, children, onClick, href, danger }: { icon?: IconName; children: ReactNode; onClick?: () => void; href?: string; danger?: boolean }) {
  const cls = cx(
    "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[15.5px] transition-colors hover:bg-linen",
    danger ? "text-brick" : "text-ink",
  );
  const inner = (
    <>
      {icon && <Icon name={icon} className={danger ? "" : "text-ink-3"} />}
      <span className="flex-1">{children}</span>
    </>
  );
  return href ? (
    <Link href={href} className={cls} onClick={onClick}>
      {inner}
    </Link>
  ) : (
    <button className={cls} onClick={onClick}>
      {inner}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Tooltip                                                            */
/* ------------------------------------------------------------------ */
export function Tip({ text, children, side = "top" }: { text: ReactNode; children: ReactNode; side?: "top" | "bottom" }) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cx(
          "pointer-events-none absolute left-1/2 z-30 w-max max-w-[240px] -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-[13.5px] leading-snug font-medium text-ivory opacity-0 shadow-lg transition-[opacity,transform] delay-0 duration-150 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-focus-within/tip:opacity-100",
          side === "top" ? "bottom-[calc(100%+6px)] translate-y-1 group-hover/tip:translate-y-0" : "top-[calc(100%+6px)] -translate-y-1 group-hover/tip:translate-y-0",
        )}
      >
        {text}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Toasts                                                             */
/* ------------------------------------------------------------------ */
export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-3 md:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex min-h-11 max-w-[min(440px,100%)] items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-4 text-[15.5px] text-ivory shadow-[var(--shadow-3)]"
          style={{ animation: "toast-in 320ms var(--ease-spring) both" }}
        >
          {t.tone === "success" && <SuccessCheck size={18} />}
          {t.tone === "error" && <Icon name="alert" className="text-clay-300" />}
          <span className="flex-1 py-1">{t.text}</span>
          {t.action && (
            <button
              className="btn btn-sm bg-white/12 text-ivory hover:bg-white/20"
              onClick={() => {
                t.action!.run();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button className="grid h-8 w-8 place-items-center rounded-full text-ivory/60 hover:text-ivory" onClick={() => dismissToast(t.id)} aria-label="Dismiss">
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Segmented control with sliding thumb                               */
/* ------------------------------------------------------------------ */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = "md",
  label,
  full,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; icon?: IconName }[];
  size?: "sm" | "md";
  label: string;
  full?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const el = wrap.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(value)}"]`);
    if (el) setThumb({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, options.length]);
  return (
    <div ref={wrap} role="radiogroup" aria-label={label} className={cx("relative inline-flex rounded-full bg-linen p-1", full && "flex w-full")}>
      {thumb && (
        <span
          className="absolute top-1 bottom-1 rounded-full bg-white shadow-[var(--shadow-1)] transition-[left,width] duration-300 ease-[var(--ease-out)]"
          style={{ left: thumb.left, width: thumb.width }}
        />
      )}
      {options.map((o) => (
        <button
          key={o.value}
          data-value={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap transition-colors",
            size === "sm" ? "h-7 px-3 text-[14px]" : "h-8 px-3.5 text-[15px]",
            full && "flex-1",
            value === o.value ? "text-ink" : "text-ink-3 hover:text-ink-2",
          )}
        >
          {o.icon && <Icon name={o.icon} size={17} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Toggle and checkbox                                                */
/* ------------------------------------------------------------------ */
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 py-1.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-[14px] text-ink-3">{hint}</span>}
      </span>
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx("relative mt-0.5 h-6 w-10 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-sage-600" : "bg-ink/15")}
      >
        <span
          className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-300 ease-[var(--ease-spring)]"
          style={{ transform: checked ? "translateX(16px)" : "none" }}
        />
      </button>
    </label>
  );
}

export function Checkbox({ checked, onChange, children, strike }: { checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; strike?: boolean }) {
  return (
    <label className="group flex cursor-pointer items-start gap-3 py-1">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className={cx(
          "mt-[1px] grid h-5 w-5 shrink-0 place-items-center rounded-[6px] transition-[background-color,box-shadow,transform] duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-sage-600 group-active:scale-90",
          checked ? "bg-sage-600" : "bg-white shadow-[inset_0_0_0_1.5px_var(--color-ink-3)]",
        )}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M20 6 9 17l-5-5"
            style={{ strokeDasharray: 24, strokeDashoffset: checked ? 0 : 24, transition: "stroke-dashoffset 260ms var(--ease-out) 60ms" }}
          />
        </svg>
      </span>
      {children && <span className={cx("min-w-0 flex-1 text-[16px] transition-colors", checked && strike && "text-ink-3 line-through decoration-ink-3/50")}>{children}</span>}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/*  Range slider with value bubble                                     */
/* ------------------------------------------------------------------ */
export function Range({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  format: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="label mb-0">{label}</span>
        <span className="num text-[15.5px] font-semibold">
          <PopNumber value={format(value)} />
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range w-full"
        style={{ "--pct": `${pct}%` } as CSSProperties}
      />
      <style>{`
        .range{-webkit-appearance:none;appearance:none;height:28px;background:transparent;cursor:pointer}
        .range::-webkit-slider-runnable-track{height:6px;border-radius:99px;background:linear-gradient(to right,var(--color-sage-600) var(--pct),var(--color-sand) var(--pct))}
        .range::-moz-range-track{height:6px;border-radius:99px;background:linear-gradient(to right,var(--color-sage-600) var(--pct),var(--color-sand) var(--pct))}
        .range::-webkit-slider-thumb{-webkit-appearance:none;margin-top:-8px;width:22px;height:22px;border-radius:50%;background:white;box-shadow:0 1px 3px rgb(0 0 0/.25),0 0 0 1px rgb(0 0 0/.06);transition:transform .15s}
        .range::-moz-range-thumb{width:22px;height:22px;border:0;border-radius:50%;background:white;box-shadow:0 1px 3px rgb(0 0 0/.25)}
        .range:active::-webkit-slider-thumb{transform:scale(1.15)}
      `}</style>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Accordion (animated height via grid rows)                          */
/* ------------------------------------------------------------------ */
export function Accordion({ title, children, defaultOpen, meta, icon }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean; meta?: ReactNode; icon?: IconName }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const id = useId();
  return (
    <div className="border-b border-line last:border-0">
      <button aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 py-4 text-left">
        {icon && <Icon name={icon} className="text-sage-600" />}
        <span className="flex-1 text-[16px] font-semibold">{title}</span>
        {meta && <span className="text-[14.5px] text-ink-3">{meta}</span>}
        <Icon name="chevronDown" className={cx("text-ink-3 transition-transform duration-300", open && "rotate-180")} />
      </button>
      <div id={id} className="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out)]" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
        <div className="overflow-hidden">
          <div className="pb-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Tabs with sliding underline                                        */
/* ------------------------------------------------------------------ */
export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode; count?: number }[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const el = wrap.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(value)}"]`);
    if (el) {
      setBar({ left: el.offsetLeft, width: el.offsetWidth });
      const box = wrap.current!;
      if (el.offsetLeft < box.scrollLeft || el.offsetLeft + el.offsetWidth > box.scrollLeft + box.clientWidth)
        box.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
    }
  }, [value, tabs.length]);
  return (
    <div ref={wrap} role="tablist" className="scroll-x relative flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          data-value={t.value}
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx("relative shrink-0 px-3 py-3 text-[15.5px] font-medium whitespace-nowrap transition-colors", value === t.value ? "text-ink" : "text-ink-3 hover:text-ink-2")}
        >
          {t.label}
          {t.count != null && <span className="num ml-1.5 text-[13.5px] text-ink-3">{t.count}</span>}
        </button>
      ))}
      {bar && <span className="absolute bottom-0 h-[2px] rounded-full bg-ink transition-[left,width] duration-300 ease-[var(--ease-out)]" style={{ left: bar.left, width: bar.width }} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Stepper                                                            */
/* ------------------------------------------------------------------ */
export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s} className="flex flex-1 items-center gap-2" aria-current={i === current ? "step" : undefined}>
          <span
            className={cx(
              "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[13.5px] font-bold transition-colors duration-300",
              i < current ? "bg-sage-600 text-white" : i === current ? "bg-ink text-ivory" : "bg-linen text-ink-3",
            )}
          >
            {i < current ? <Icon name="check" size={15} strokeWidth={3} /> : i + 1}
          </span>
          <span className={cx("hidden text-[14px] font-medium sm:block", i === current ? "text-ink" : "text-ink-3")}>{s}</span>
          {i < steps.length - 1 && <span className={cx("h-px flex-1 transition-colors duration-500", i < current ? "bg-sage-500" : "bg-line")} />}
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/*  Small pieces                                                       */
/* ------------------------------------------------------------------ */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cx("skeleton", className)} style={style} aria-hidden />;
}

export function Empty({ icon = "sparkle", title, body, action }: { icon?: IconName; title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="bg-contour flex flex-col items-center rounded-[var(--radius-lg)] px-6 py-12 text-center">
      <span className="relative mb-4 grid h-14 w-14 place-items-center rounded-full bg-white text-sage-600 shadow-[var(--shadow-1)]">
        <span className="absolute inset-0 rounded-full bg-sage-200/60" style={{ animation: "organic 9s ease-in-out infinite" }} />
        <Icon name={icon} size={24} className="relative" />
      </span>
      <h3 className="display text-[20px]">{title}</h3>
      {body && <p className="mt-1.5 max-w-sm text-[15.5px] text-ink-3">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Crumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-[14.5px] text-ink-3">
      {items.map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          {c.href ? (
            <Link href={c.href} className="hover:text-ink">
              {c.label}
            </Link>
          ) : (
            <span aria-current="page" className="text-ink-2">
              {c.label}
            </span>
          )}
          {i < items.length - 1 && <Icon name="chevronRight" size={15} />}
        </span>
      ))}
    </nav>
  );
}

export function Pagination({ page, pages, onChange, label }: { page: number; pages: number; onChange: (p: number) => void; label: (p: number, n: number) => string }) {
  if (pages <= 1) return null;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <nav className="mt-8 flex items-center justify-center gap-1" aria-label={label(page, pages)}>
      <button className="icon-btn" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <Icon name="chevronLeft" />
      </button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-ink-3">…</span>}
          <button
            onClick={() => onChange(n)}
            aria-current={n === page ? "page" : undefined}
            className={cx("num h-10 min-w-10 rounded-full px-3 text-[15.5px] font-medium transition-colors", n === page ? "bg-ink text-ivory" : "hover:bg-linen")}
          >
            {n}
          </button>
        </span>
      ))}
      <button className="icon-btn" disabled={page === pages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <Icon name="chevronRight" />
      </button>
    </nav>
  );
}

export function Carousel({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(onScroll, []);
  const go = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="group/car relative" role="region" aria-label={label}>
      <div ref={ref} onScroll={onScroll} className="scroll-x snap-x -mx-4 flex gap-4 px-4 pb-2 md:-mx-0 md:px-0">
        {Children.map(children, (c) => (
          <div className="snap-start shrink-0">{c}</div>
        ))}
      </div>
      {!edge.start && (
        <button onClick={() => go(-1)} className="icon-btn absolute top-1/2 -left-4 hidden -translate-y-1/2 bg-white shadow-[var(--shadow-2)] md:grid" aria-label="Scroll left">
          <Icon name="chevronLeft" />
        </button>
      )}
      {!edge.end && (
        <button onClick={() => go(1)} className="icon-btn absolute top-1/2 -right-4 hidden -translate-y-1/2 bg-white shadow-[var(--shadow-2)] md:grid" aria-label="Scroll right">
          <Icon name="chevronRight" />
        </button>
      )}
    </div>
  );
}

/** Animated number or short text: old value slides out, new one pops in. */
export function PopNumber({ value }: { value: string | number }) {
  return (
    <span key={String(value)} className="inline-block" style={{ animation: "pop-num 360ms var(--ease-spring) both" }}>
      {value}
      <style>{`@keyframes pop-num{from{opacity:0;transform:translateY(40%) scale(.9);filter:blur(2px)}to{opacity:1;transform:none;filter:none}}`}</style>
    </span>
  );
}

/** Text that swaps with a blur cross-fade (labels that change state). */
export function SwapText({ children }: { children: string }) {
  return (
    <span key={children} className="inline-block" style={{ animation: "text-reveal 280ms var(--ease-out) both" }}>
      {children}
    </span>
  );
}

/** Icon swap (transition 6): the old icon spins out while the new one spins in. */
export function IconSwap({ on, a, b, size = 18 }: { on: boolean; a: IconName; b: IconName; size?: number }) {
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <Icon name={a} size={size} className="absolute transition-[transform,opacity] duration-300 ease-[var(--ease-spring)]" style={{ opacity: on ? 0 : 1, transform: on ? "rotate(-90deg) scale(.4)" : "none" }} />
      <Icon name={b} size={size} className="absolute transition-[transform,opacity] duration-300 ease-[var(--ease-spring)]" style={{ opacity: on ? 1 : 0, transform: on ? "none" : "rotate(90deg) scale(.4)" }} />
    </span>
  );
}

export function SuccessCheck({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="11" fill="var(--color-sage-500)" style={{ animation: "pop 300ms var(--ease-spring) both" }} />
      <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: 18, strokeDashoffset: 18, animation: "draw 300ms 180ms var(--ease-out) forwards" }} />
    </svg>
  );
}

export function Avatar({ name, tone = "sage", size = 32, ring }: { name: string; tone?: "sage" | "clay"; size?: number; ring?: boolean }) {
  return (
    <span
      className={cx(
        "inline-grid shrink-0 place-items-center rounded-full font-semibold text-white select-none",
        tone === "sage" ? "bg-sage-600" : "bg-clay-500",
        ring && "ring-2 ring-ivory",
      )}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Overlapping avatars that fan out on hover. */
export function AvatarGroup({ people, size = 26 }: { people: { name: string; tone: "sage" | "clay" }[]; size?: number }) {
  return (
    <span className="group/av inline-flex">
      {people.map((p, i) => (
        <span key={p.name} className="transition-[margin] duration-200 ease-[var(--ease-out)]" style={{ marginLeft: i ? -size * 0.35 : 0 }}>
          <Tip text={p.name}>
            <Avatar name={p.name} tone={p.tone} size={size} ring />
          </Tip>
        </span>
      ))}
      <style>{`.group\\/av:hover>span+span{margin-left:4px!important}`}</style>
    </span>
  );
}

/** Heart with a burst: the like button. */
export function HeartButton({ on, onToggle, label, size = "md", partnerOn }: { on: boolean; onToggle: () => void; label: string; size?: "sm" | "md"; partnerOn?: boolean }) {
  const [burst, setBurst] = useState(0);
  return (
    <button
      aria-pressed={on}
      aria-label={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!on) setBurst((b) => b + 1);
        onToggle();
      }}
      className={cx(
        "relative grid place-items-center rounded-full backdrop-blur-md transition-colors",
        size === "sm" ? "h-9 w-9" : "h-11 w-11",
        on ? "bg-white text-clay-500" : "bg-white/80 text-ink-2 hover:text-clay-500",
      )}
    >
      {burst > 0 && <span key={burst} className="absolute inset-0 rounded-full border-2 border-clay-400" style={{ animation: "ring 500ms var(--ease-out) both" }} />}
      <Icon
        name="heart"
        size={size === "sm" ? 17 : 20}
        fill={on ? "currentColor" : "none"}
        style={{ animation: on && burst ? "heart-burst 450ms var(--ease-spring)" : undefined }}
        key={on ? "on" + burst : "off"}
      />
      {partnerOn && <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-sage-500 ring-2 ring-white" />}
    </button>
  );
}

/** Confetti burst in the couple's palette. */
export function Confetti({ fire }: { fire: number }) {
  if (!fire) return null;
  const colors = ["#758a52", "#c2643c", "#b7862c", "#e39c78", "#cbd5b6", "#1e2219"];
  return (
    <Portal>
      <div key={fire} className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden>
        {Array.from({ length: 90 }, (_, i) => {
          const left = Math.random() * 100;
          const delay = Math.random() * 250;
          const dur = 1600 + Math.random() * 1400;
          const w = 6 + Math.random() * 6;
          return (
            <span
              key={i}
              className="absolute top-0 block"
              style={
                {
                  left: `${left}%`,
                  width: w,
                  height: w * (Math.random() > 0.5 ? 0.45 : 1),
                  borderRadius: Math.random() > 0.6 ? 99 : 2,
                  background: colors[i % colors.length],
                  "--dx": `${(Math.random() - 0.5) * 260}px`,
                  "--rot": `${(Math.random() - 0.5) * 1080}deg`,
                  animation: `confetti-fall ${dur}ms ${delay}ms cubic-bezier(.2,.6,.4,1) both`,
                } as CSSProperties
              }
            />
          );
        })}
      </div>
    </Portal>
  );
}

/** A card that tilts in 3D toward the pointer. */
export function Tilt({ children, className, max = 6 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const fine = useMediaQuery("(hover: hover) and (pointer: fine)");
  return (
    <div
      ref={ref}
      className={cx("tilt", className)}
      style={{ perspective: 900 }}
      onPointerMove={(e) => {
        if (!fine || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        ref.current.style.transform = `perspective(900px) rotateX(${-y * max}deg) rotateY(${x * max}deg) translateZ(0)`;
      }}
      onPointerLeave={() => ref.current && (ref.current.style.transform = "")}
    >
      {children}
    </div>
  );
}

/** Image that fades in from a skeleton once loaded, with a credit. */
export function Photo({ src, alt, className, credit, creditLink, priority, sizes }: { src: string | null | undefined; alt: string; className?: string; credit?: string; creditLink?: string; priority?: boolean; sizes?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className={cx("relative overflow-hidden bg-linen", className)}>
      {!loaded && !failed && <div className="skeleton absolute inset-0 rounded-none" />}
      {(failed || src === null) && <div className="bg-grain-sage absolute inset-0 opacity-80" />}
      {src && !failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          sizes={sizes}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover transition-[opacity,transform,filter] duration-700 ease-[var(--ease-out)]"
          style={{ opacity: loaded ? 1 : 0, transform: loaded ? "none" : "scale(1.04)", filter: loaded ? "none" : "blur(8px)" }}
        />
      )}
      {credit && loaded && (
        <a
          href={creditLink || undefined}
          target="_blank"
          rel="noreferrer"
          className="absolute right-2 bottom-2 z-10 rounded-full bg-black/35 px-2 py-0.5 text-[13px] text-white/90 backdrop-blur-sm hover:bg-black/55"
          onClick={(e) => e.stopPropagation()}
        >
          {credit}
        </a>
      )}
    </div>
  );
}

/** Text input with a clear button whose text dissolves away. */
export function SearchInput({ value, onChange, placeholder, autoFocus, onKeyDown, inputRef }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean; onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void; inputRef?: React.Ref<HTMLInputElement> }) {
  const [ghost, setGhost] = useState<string | null>(null);
  return (
    <div className="relative">
      <Icon name="search" className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
      <input
        ref={inputRef}
        value={value}
        autoFocus={autoFocus}
        onKeyDown={onKeyDown}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="field pr-10 pl-10"
        aria-label={placeholder}
      />
      {ghost && (
        <span className="pointer-events-none absolute top-1/2 left-10 -translate-y-1/2 text-ink" style={{ animation: "dissolve 320ms var(--ease-out) both" }} onAnimationEnd={() => setGhost(null)}>
          {ghost}
        </span>
      )}
      {value && (
        <button
          className="absolute top-1/2 right-2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-linen hover:text-ink"
          onClick={() => {
            setGhost(value);
            onChange("");
          }}
          aria-label="Clear"
        >
          <Icon name="close" size={17} />
        </button>
      )}
    </div>
  );
}

/** Field wrapper that shakes when it gets an error. */
export function Field({ label, hint, error, children }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <div className="mb-4" style={{ animation: error ? "shake 360ms var(--ease-in-out)" : undefined }} key={error ?? "ok"}>
      <span className="label">{label}</span>
      {children}
      {error ? <p className="mt-1.5 text-[14px] font-medium text-brick">{error}</p> : hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/** Section header used across pages. */
export function SectionHead({ eyebrow, title, action, sub }: { eyebrow?: ReactNode; title: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h2 className="display text-[26px] leading-tight md:text-[30px]">{title}</h2>
        {sub && <p className="mt-1.5 max-w-2xl text-[16px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** Progress ring. */
export function Ring({ value, size = 44, stroke = 4, children, tone = "sage" }: { value: number; size?: number; stroke?: number; children?: ReactNode; tone?: "sage" | "clay" }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-sand)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone === "sage" ? "var(--color-sage-600)" : "var(--color-clay-500)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))}
          style={{ transition: "stroke-dashoffset 800ms var(--ease-out)" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[13.5px] font-semibold">{children}</span>
    </span>
  );
}
