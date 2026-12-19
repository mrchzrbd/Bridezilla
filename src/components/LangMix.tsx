import { LANGS, fmtMin, type Lang } from "@/lib/model";
import { cx } from "./ui";

/** Share of playing time per language, as one stacked bar with a legend. */
export function LangMix({ ms, dark, compact }: { ms: Record<Lang, number>; dark?: boolean; compact?: boolean }) {
  const total = Object.values(ms).reduce((a, b) => a + b, 0);
  if (!total) return null;
  const rows = LANGS.filter((l) => ms[l.id] > 0);
  return (
    <div>
      <div className={cx("flex h-2.5 overflow-hidden rounded-full", dark ? "bg-white/15" : "bg-ink/8")} role="img" aria-label={rows.map((l) => `${l.short} ${Math.round((ms[l.id] / total) * 100)}%`).join(", ")}>
        {rows.map((l) => (
          <span key={l.id} className="h-full transition-[width] duration-500 first:rounded-l-full last:rounded-r-full" style={{ width: `${(ms[l.id] / total) * 100}%`, background: l.color, boxShadow: dark ? "inset -1px 0 0 rgb(0 0 0 / .15)" : "inset -1px 0 0 white" }} />
        ))}
      </div>
      {!compact && (
        <ul className={cx("mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]", dark ? "text-ivory/75" : "text-ink-2")}>
          {rows.map((l) => (
            <li key={l.id} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: l.color }} />
              {l.short} <span className="num opacity-70">{Math.round((ms[l.id] / total) * 100)}% · {fmtMin(ms[l.id] / 60_000)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
