"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import { cx } from "./ui";
import { loadMaplibre } from "@/lib/maplibre";

export interface MapPoint {
  id: string;
  lat: number;
  lon: number;
  label: string;
  sub?: string;
  tone?: "sage" | "clay" | "ink" | "muted";
  /** show the label as a price-style pill instead of a dot */
  pill?: boolean;
  number?: number;
  href?: string;
}

/**
 * MapLibre with free OpenFreeMap tiles (no key, no bill).
 * Points become small labelled pins; `route` draws a line in order.
 */
export function MapView({
  points,
  route,
  className,
  onSelect,
  selected,
  zoom,
  center,
  maxZoom = 9,
}: {
  points: MapPoint[];
  route?: boolean;
  className?: string;
  onSelect?: (id: string) => void;
  selected?: string | null;
  zoom?: number;
  center?: [number, number];
  /** how close fitting the points may zoom: 9 for a region, 14 for a town */
  maxZoom?: number;
}) {
  const fitted = useRef("");
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadMaplibre()
      .then((ml) => {
        if (cancelled || !box.current) return;
        const m = new ml.Map({
          container: box.current,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: center ? [center[1], center[0]] : [10, 30],
          zoom: zoom ?? 1.4,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        m.on("load", () => !cancelled && setReady(true));
        m.on("error", (e: { error?: { message?: string } }) => {
          if (String(e.error?.message ?? "").includes("style")) setFailed(true);
        });
        map.current = m;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    let cancelled = false;
    loadMaplibre().then((ml) => {
      if (cancelled) return;
      markers.current.forEach((mk) => mk.remove());
      markers.current = points.map((p) => {
        const el = document.createElement("button");
        el.type = "button";
        el.setAttribute("aria-label", p.label);
        el.className = cx("map-pin", `map-pin-${p.tone ?? "sage"}`, selected === p.id && "is-selected", p.pill && "map-pin-pill");
        el.innerHTML = p.pill
          ? `<span class="map-pill">${escapeHtml(p.label)}</span>`
          : `<span class="map-dot">${p.number ?? ""}</span><span class="map-label">${escapeHtml(p.label)}</span>`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          onSelect?.(p.id);
        });
        return new ml.Marker(p.pill ? { element: el, anchor: "bottom" } : { element: el, anchor: "left", offset: [-9, 0] }).setLngLat([p.lon, p.lat]).addTo(m);
      });

      const src = m.getSource("route") as GeoJSONSource | undefined;
      const line = { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: points.map((p) => [p.lon, p.lat]) } };
      if (route && points.length > 1) {
        if (src) src.setData(line);
        else {
          m.addSource("route", { type: "geojson", data: line });
          m.addLayer({ id: "route", type: "line", source: "route", paint: { "line-color": "#c2643c", "line-width": 2.5, "line-dasharray": [2, 1.5] } });
        }
      } else if (src) src.setData({ ...line, geometry: { ...line.geometry, coordinates: [] } });

      // refit only when the set of points changes, not on hover
      const key = points.map((p) => p.id).join("|");
      if (key === fitted.current) return;
      fitted.current = key;
      if (points.length > 1 && !center) {
        const b = new ml.LngLatBounds();
        points.forEach((p) => b.extend([p.lon, p.lat]));
        m.fitBounds(b, { padding: 60, maxZoom, duration: 600 });
      } else if (points.length === 1 && !center) m.flyTo({ center: [points[0].lon, points[0].lat], zoom: zoom ?? Math.min(maxZoom + 2, 15), duration: 600 });
    });
    return () => {
      cancelled = true;
    };
  }, [points, ready, route, selected, onSelect, center, zoom, maxZoom]);

  return (
    <div className={cx("relative overflow-hidden rounded-[var(--radius-lg)] bg-linen", className)}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {!ready && !failed && <div className="skeleton absolute inset-0 rounded-none" />}
      {failed && <TileMap points={points} selected={selected} onSelect={onSelect} center={center} zoom={zoom} />}
      <style>{`
        .map-pin{display:flex;align-items:center;gap:6px;cursor:pointer;background:none;border:0;padding:0}
        .map-dot{display:grid;place-items:center;min-width:18px;height:18px;border-radius:99px;border:2.5px solid white;box-shadow:0 1px 4px rgb(0 0 0/.3);font:700 10px var(--font-sans);color:white;transition:transform .15s}
        .map-pin-sage .map-dot{background:var(--color-sage-600)}
        .map-pin-clay .map-dot{background:var(--color-clay-500)}
        .map-pin-ink .map-dot{background:var(--color-ink)}
        .map-pin-muted .map-dot{background:var(--color-ink-3);min-width:12px;height:12px;border-width:2px}
        .map-label{font:600 11.5px var(--font-sans);color:var(--color-ink);background:rgb(255 255 255/.92);padding:2px 7px;border-radius:99px;box-shadow:0 1px 3px rgb(0 0 0/.12);white-space:nowrap;opacity:0;transform:translateX(-4px);transition:opacity .15s,transform .15s;pointer-events:none}
        .map-pin:hover .map-label,.map-pin:focus-visible .map-label,.map-pin.is-selected .map-label,.map-pin-clay .map-label,.map-pin-ink .map-label{opacity:1;transform:none}
        .map-pin:hover .map-dot,.map-pin.is-selected .map-dot{transform:scale(1.25)}
        .map-pill{display:block;font:700 12px var(--font-sans);color:var(--color-ink);background:white;padding:4px 9px;border-radius:99px;box-shadow:0 1px 5px rgb(0 0 0/.25);white-space:nowrap;transition:transform .15s,background .15s,color .15s}
        .map-pin-pill.is-selected .map-pill,.map-pin-pill:hover .map-pill{background:var(--color-ink);color:white;transform:scale(1.12)}
        .map-pin{z-index:1}.map-pin:hover,.map-pin.is-selected{z-index:5}
      `}</style>
    </div>
  );
}

/* Without WebGL (old devices, some browsers in power-saving mode) the same pins sit on plain raster tiles. */
const TILE = 256;
const lon2x = (lon: number, z: number) => ((lon + 180) / 360) * TILE * 2 ** z;
const lat2y = (lat: number, z: number) => {
  const r = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * TILE * 2 ** z;
};

function TileMap({ points, selected, onSelect, center, zoom }: { points: MapPoint[]; selected?: string | null; onSelect?: (id: string) => void; center?: [number, number]; zoom?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w, h } = size;
  const pts = points.length ? points : center ? [{ id: "c", lat: center[0], lon: center[1], label: "" }] : [];
  let z = zoom ? Math.round(zoom) : 12;
  let cx0 = 0, cy0 = 0;
  if (w && h && pts.length) {
    const la = pts.map((p) => p.lat), lo = pts.map((p) => p.lon);
    const c = center ?? [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...lo) + Math.max(...lo)) / 2];
    if (!zoom || pts.length > 1) {
      for (z = 14; z > 1; z--) {
        const dx = lon2x(Math.max(...lo), z) - lon2x(Math.min(...lo), z);
        const dy = lat2y(Math.min(...la), z) - lat2y(Math.max(...la), z);
        if (dx < w - 100 && dy < h - 90) break;
      }
      if (pts.length === 1) z = Math.min(z, 11);
    }
    cx0 = lon2x(c[1], z) - w / 2;
    cy0 = lat2y(c[0], z) - h / 2;
  }
  const tiles: { x: number; y: number; left: number; top: number }[] = [];
  if (w && h) {
    const n = 2 ** z;
    for (let ty = Math.floor(cy0 / TILE); ty <= Math.floor((cy0 + h) / TILE); ty++)
      for (let tx = Math.floor(cx0 / TILE); tx <= Math.floor((cx0 + w) / TILE); tx++)
        if (ty >= 0 && ty < n) tiles.push({ x: ((tx % n) + n) % n, y: ty, left: tx * TILE - cx0, top: ty * TILE - cy0 });
  }
  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden bg-[#f2efe9]">
      {tiles.map((t) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={`${z}/${t.x}/${t.y}/${t.left}`} src={`https://tile.openstreetmap.org/${z}/${t.x}/${t.y}.png`} alt="" className="absolute select-none" style={{ left: t.left, top: t.top, width: TILE, height: TILE }} draggable={false} referrerPolicy="strict-origin-when-cross-origin" />
      ))}
      {w > 0 && points.map((p) => {
        const x = lon2x(p.lon, z) - cx0, y = lat2y(p.lat, z) - cy0;
        return (
          <button
            key={p.id}
            type="button"
            aria-label={p.label}
            onClick={() => onSelect?.(p.id)}
            className={cx("map-pin absolute", `map-pin-${p.tone ?? "sage"}`, selected === p.id && "is-selected", p.pill && "map-pin-pill")}
            style={p.pill ? { left: x, top: y, transform: "translate(-50%,-100%)" } : { left: x - 9, top: y - 9 }}
          >
            {p.pill ? <span className="map-pill">{p.label}</span> : <><span className="map-dot">{p.number ?? ""}</span><span className="map-label">{p.label}</span></>}
          </button>
        );
      })}
      <span className="absolute right-1 bottom-1 rounded bg-white/80 px-1 text-[11.5px] text-ink-3">© OpenStreetMap contributors</span>
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
