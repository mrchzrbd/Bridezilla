/** A wall socket of an IEC plug type (A–O), drawn simply so the couple can recognise it at a glance. */
export function PlugSocket({ type, size = 44, ok }: { type: string; size?: number; ok?: boolean }) {
  const t = type.trim().toUpperCase();
  const hole = "fill-ink";
  const slot = (x: number, y: number, w: number, h: number, r = 0) => (
    <rect key={`${x}${y}${w}${r}`} x={x} y={y} width={w} height={h} rx={0.8} className={hole} transform={r ? `rotate(${r} ${x + w / 2} ${y + h / 2})` : undefined} />
  );
  const pin = (x: number, y: number, r = 2.4) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} className={hole} />;
  const parts: Record<string, React.ReactNode[]> = {
    A: [slot(12.5, 14, 3, 10), slot(24.5, 14, 3, 10)],
    B: [slot(12.5, 12, 3, 9), slot(24.5, 12, 3, 9), pin(20, 28, 2.6)],
    C: [pin(14, 20), pin(26, 20)],
    D: [pin(13, 15, 2.6), pin(27, 15, 2.6), pin(20, 28, 3.4)],
    E: [pin(14, 20), pin(26, 20), <circle key="e" cx={20} cy={11} r={2.2} className="fill-clay-500" />],
    F: [pin(14, 20), pin(26, 20), slot(18, 6.5, 4, 2.2), slot(18, 31.3, 4, 2.2)],
    G: [slot(18.5, 9, 3, 8), slot(9.5, 24, 8, 3), slot(22.5, 24, 8, 3)],
    H: [slot(12, 13, 3, 8, -30), slot(25, 13, 3, 8, 30), slot(18.5, 25, 3, 7)],
    I: [slot(12, 12, 3, 9, 30), slot(25, 12, 3, 9, -30), slot(18.5, 25, 3, 8)],
    J: [pin(13, 18), pin(27, 18), pin(20, 25)],
    K: [pin(14, 16), pin(26, 16), <path key="k" d="M17 26 a3 3 0 0 0 6 0 z" className={hole} />],
    L: [pin(11, 20), pin(20, 20), pin(29, 20)],
    M: [pin(13, 15, 3), pin(27, 15, 3), pin(20, 28, 4)],
    N: [pin(13, 17), pin(27, 17), pin(20, 24)],
    O: [slot(12, 12, 3, 9, 30), slot(25, 12, 3, 9, -30), slot(18.5, 25, 3, 8)],
  };
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={`Type ${t}`}>
      <rect x={1.5} y={1.5} width={37} height={37} rx={9} className={ok ? "fill-sage-50 stroke-sage-400" : "fill-white stroke-line"} strokeWidth={1.5} />
      <circle cx={20} cy={20} r={15} className="fill-linen" />
      {parts[t] ?? <text x={20} y={24} textAnchor="middle" className="fill-ink text-[13.5px] font-bold">{t}</text>}
    </svg>
  );
}
