/** Line-art sprigs in the style of the wedding stationery. */
export function Sprig({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 220 120"
      className={className}
      aria-hidden="true"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 108 C 60 92, 120 70, 212 18" />
      <path d="M48 95 C 40 78, 46 62, 62 54 C 66 70, 60 86, 48 95 Z" />
      <path d="M48 95 C 54 80, 58 68, 62 54" />
      <path d="M58 92 C 72 98, 90 96, 100 84 C 86 78, 70 80, 58 92 Z" />
      <path d="M58 92 C 72 90, 86 88, 100 84" />
      <path d="M96 76 C 88 60, 94 44, 110 36 C 114 52, 108 68, 96 76 Z" />
      <path d="M96 76 C 102 62, 106 50, 110 36" />
      <path d="M108 72 C 122 78, 140 74, 148 62 C 134 56, 118 60, 108 72 Z" />
      <path d="M108 72 C 122 68, 136 66, 148 62" />
      <path d="M142 54 C 136 40, 142 26, 156 20 C 160 34, 154 48, 142 54 Z" />
      <path d="M150 50 C 164 54, 178 50, 184 40 C 172 36, 158 40, 150 50 Z" />
      <circle cx="196" cy="24" r="2.2" fill="currentColor" />
      <circle cx="188" cy="16" r="1.8" fill="currentColor" />
      <circle cx="204" cy="32" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function Branch({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 200" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
      <path d="M60 196 C 58 150, 62 90, 60 6" />
      {[30, 60, 90, 120, 150].map((y, i) => (
        <g key={y}>
          <path d={`M60 ${y + 10} C ${40 - i} ${y}, ${28 - i} ${y - 14}, ${30 - i} ${y - 26} C ${46} ${y - 20}, ${56} ${y - 6}, 60 ${y + 10} Z`} />
          <path d={`M60 ${y + 24} C ${80 + i} ${y + 14}, ${92 + i} ${y}, ${90 + i} ${y - 12} C ${74} ${y - 6}, ${64} ${y + 8}, 60 ${y + 24} Z`} />
        </g>
      ))}
      <circle cx="60" cy="6" r="2.4" fill="currentColor" />
    </svg>
  );
}

/** Small line icons per vibe, drawn in the same stroke style. */
export function VibeIcon({ vibe, className = "h-5 w-5" }: { vibe: string; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<string, React.ReactNode> = {
    beach: <><path d="M3 18c3-2 6-2 9 0s6 2 9 0" /><path d="M12 15V5" /><path d="M12 5c-4 0-7 2-8 5 3-1 5-1 8 0 3-1 5-1 8 0-1-3-4-5-8-5z" /></>,
    mountain: <><path d="M2 20l7-12 4 6 3-4 6 10z" /><path d="M7.5 11l1.5 1.5L11 11" /></>,
    city: <><path d="M3 21V9l5-3v15" /><path d="M8 21V4h7v17" /><path d="M15 21v-9h6v9" /><path d="M2 21h20" /></>,
    culture: <><path d="M3 21h18" /><path d="M4 9h16" /><path d="M12 3l9 5H3z" /><path d="M6 9v9M10 9v9M14 9v9M18 9v9" /></>,
    food: <><path d="M7 3v8a2 2 0 0 0 4 0V3" /><path d="M9 11v10" /><path d="M17 3c-2 2-2 6 0 8v10" /></>,
    adventure: <><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5z" /></>,
    wellness: <><path d="M12 20c-3-2-4-5-4-8 0-2 1.5-4 4-6 2.5 2 4 4 4 6 0 3-1 6-4 8z" /><path d="M12 20c-4 0-8-2-9-6 2-.5 4 0 5.5 1" /><path d="M12 20c4 0 8-2 9-6-2-.5-4 0-5.5 1" /></>,
    nightlife: <><path d="M8 3h8l-4 8z" /><path d="M12 11v8" /><path d="M8 21h8" /></>,
    nature: <><path d="M12 22V12" /><path d="M12 12c-5 0-8-3-8-8 5 0 8 3 8 8z" /><path d="M12 15c4 0 7-3 7-7-4 0-7 3-7 7z" /></>,
    wildlife: <><circle cx="7" cy="8" r="2" /><circle cx="17" cy="8" r="2" /><circle cx="4" cy="13" r="1.6" /><circle cx="20" cy="13" r="1.6" /><path d="M12 12c-3 0-5 3-5 5s2 3 5 3 5-1 5-3-2-5-5-5z" /></>,
    remote: <><path d="M3 20l9-15 9 15z" /><path d="M9 20l3-5 3 5" /></>,
    romance: <><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...common}>
      {paths[vibe] ?? paths.romance}
    </svg>
  );
}
