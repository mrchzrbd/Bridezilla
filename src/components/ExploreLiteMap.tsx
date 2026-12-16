"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CDG, RINGS, greatCircle, geoCircle, type ExplorePin } from "./ExploreMap";

/**
 * The same Explore map drawn in plain SVG, for browsers without WebGL or when the tile server is down.
 * Paris, distance rings, a pin per place and the flight line all still work; you can drag and zoom.
 */
type VB = { x: number; y: number; w: number; h: number };
const P = (lat: number, lon: number): [number, number] => [lon + 180, 90 - lat];

export default function ExploreLiteMap({
  pins,
  hover,
  selected,
  arcLabel,
  onHover,
  onSelect,
  onVisible,
  fitKey,
  ringLabel,
}: {
  pins: ExplorePin[];
  hover: string | null;
  selected: string | null;
  arcLabel: (id: string) => string;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  onVisible?: (ids: string[]) => void;
  fitKey: string;
  ringLabel: (km: number) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [land, setLand] = useState("");
  const [size, setSize] = useState({ w: 600, h: 500 });
  const [vb, setVb] = useState<VB>({ x: 0, y: 10, w: 360, h: 160 });
  const drag = useRef<{ x: number; y: number; vb: VB; moved: boolean } | null>(null);
  const cb = useRef({ onVisible, pins });
  cb.current = { onVisible, pins };

  useEffect(() => {
    import("@/data/worldLand").then((m) => setLand(m.LAND_PATH));
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width || 600, h: e.contentRect.height || 500 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // keep the view's aspect ratio equal to the box's
  const fit = (v: VB): VB => {
    const ar = size.w / size.h;
    let { x, y, w, h } = v;
    if (w / h > ar) {
      const nh = w / ar;
      y -= (nh - h) / 2;
      h = nh;
    } else {
      const nw = h * ar;
      x -= (nw - w) / 2;
      w = nw;
    }
    w = Math.min(Math.max(w, 12), 420);
    h = w / ar;
    return { x, y, w, h };
  };

  // fit to the results when the filters change
  useEffect(() => {
    const live = pins.filter((p) => !p.dim);
    const pts = [P(CDG[0], CDG[1]), ...live.map((p) => P(p.lat, p.lon))];
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const pad = 10;
    const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad - 6, y1 = Math.max(...ys) + pad;
    setVb(fit({ x: x0, y: y0, w: Math.max(x1 - x0, 30), h: Math.max(y1 - y0, 20) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, size.w, size.h]);

  const report = (v: VB) => {
    const f = cb.current.onVisible;
    if (!f) return;
    f(cb.current.pins.filter((p) => {
      const [x, y] = P(p.lat, p.lon);
      return x >= v.x && x <= v.x + v.w && y >= v.y && y <= v.y + v.h;
    }).map((p) => p.id));
  };

  const zoom = (factor: number, cx = 0.5, cy = 0.5) => {
    setVb((v) => {
      const w = Math.min(Math.max(v.w * factor, 12), 420), h = (w * v.h) / v.w;
      const n = { x: v.x + (v.w - w) * cx, y: v.y + (v.h - h) * cy, w, h };
      report(n);
      return n;
    });
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(e.deltaY > 0 ? 1.2 : 1 / 1.2, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const k = size.w / vb.w; // px per map unit
  const px = (lat: number, lon: number) => {
    const [x, y] = P(lat, lon);
    return { left: (x - vb.x) * k, top: (y - vb.y) * k };
  };
  const line = (pts: [number, number][]) => pts.map(([lo, la], i) => `${i ? "L" : "M"}${(lo + 180).toFixed(2)} ${(90 - la).toFixed(2)}`).join("");

  const rings = useMemo(() => RINGS.map((km) => ({ km, d: line(geoCircle(CDG, km)), s: geoCircle(CDG, km, 4)[2] })), []);
  const active = hover ?? selected;
  const ap = active ? pins.find((p) => p.id === active) : null;
  const arc = ap ? greatCircle(CDG, [ap.lat, ap.lon]) : null;
  const mid = arc ? arc[Math.floor(arc.length / 2)] : null;
  const home = px(CDG[0], CDG[1]);
  const sw = 1 / k; // one screen pixel in map units

  return (
    <div
      ref={box}
      className="absolute inset-0 cursor-grab touch-none select-none overflow-hidden active:cursor-grabbing"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        drag.current = { x: e.clientX, y: e.clientY, vb, moved: false };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = (e.clientX - d.x) / k, dy = (e.clientY - d.y) / k;
        if (Math.abs(dx) + Math.abs(dy) > 0.2) d.moved = true;
        setVb({ ...d.vb, x: d.vb.x - dx, y: d.vb.y - dy });
      }}
      onPointerUp={() => {
        if (drag.current?.moved) report(vb);
        drag.current = null;
      }}
    >
      <svg className="absolute inset-0 h-full w-full" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
        <rect x={-400} y={-200} width={1200} height={600} fill="#d2dfdd" />
        {[-360, 0, 360].map((o) => (
          <path key={o} d={land} transform={`translate(${o} 0)`} fill="#f7f5ef" stroke="#bcc5b5" strokeWidth={sw * 0.8} />
        ))}
        {rings.map((r) => (
          <path key={r.km} d={r.d} fill="none" stroke="#6f7d5c" strokeOpacity={0.55} strokeWidth={sw * 1.2} strokeDasharray={`${sw * 3} ${sw * 3}`} />
        ))}
        {arc && (
          <>
            <path d={line(arc)} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={sw * 6} strokeLinecap="round" />
            <path d={line(arc)} fill="none" stroke="#c2643c" strokeWidth={sw * 2.6} strokeLinecap="round" />
          </>
        )}
      </svg>
      {rings.map((r) => {
        const p = px(r.s[1], r.s[0]);
        return (
          <div key={r.km} className="ring-tag pointer-events-none absolute -translate-x-1/2" style={p}>
            {ringLabel(r.km)}
          </div>
        );
      })}
      <div className="home-pin pointer-events-none absolute -translate-x-[7px] -translate-y-1/2" style={home}>
        <span className="home-dot" />
        <span className="home-label">Paris</span>
      </div>
      {pins.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-label={`${p.name}, ${p.tag}`}
          className={`xp-pin absolute -translate-x-1/2 -translate-y-full ${p.dim ? "is-dim" : ""} ${p.id === active ? "is-active" : ""} ${p.id === selected ? "is-selected" : ""}`}
          style={{ ...px(p.lat, p.lon), ["--pin" as string]: p.color, zIndex: p.id === active ? 10 : p.id === selected ? 9 : undefined }}
          onMouseEnter={() => onHover(p.id)}
          onMouseLeave={() => onHover(null)}
          onFocus={() => onHover(p.id)}
          onClick={() => onSelect(p.id)}
        >
          <span className="xp-tag">{p.tag}</span>
          <span className="xp-name">{p.name}</span>
        </button>
      ))}
      {ap && mid && (
        <div className="arc-tag pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+6px)]" style={px(mid[1], mid[0])}>
          {arcLabel(ap.id)}
        </div>
      )}
      <div className="absolute bottom-3 right-3 z-20 flex flex-col overflow-hidden rounded-lg bg-white shadow">
        <button type="button" aria-label="Zoom in" className="grid h-8 w-8 place-items-center text-[17px] hover:bg-sage-50" onClick={() => zoom(1 / 1.5)}>
          +
        </button>
        <button type="button" aria-label="Zoom out" className="grid h-8 w-8 place-items-center border-t border-line text-[17px] hover:bg-sage-50" onClick={() => zoom(1.5)}>
          −
        </button>
      </div>
    </div>
  );
}
