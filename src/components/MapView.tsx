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
}: {
  points: MapPoint[];
  route?: boolean;
  className?: string;
  onSelect?: (id: string) => void;
  selected?: string | null;
  zoom?: number;
  center?: [number, number];
}) {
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

      if (points.length > 1 && !center) {
        const b = new ml.LngLatBounds();
        points.forEach((p) => b.extend([p.lon, p.lat]));
        m.fitBounds(b, { padding: 60, maxZoom: 9, duration: 600 });
      } else if (points.length === 1 && !center) m.flyTo({ center: [points[0].lon, points[0].lat], zoom: zoom ?? 8, duration: 600 });
    });
    return () => {
      cancelled = true;
    };
  }, [points, ready, route, selected, onSelect, center, zoom]);

  return (
    <div className={cx("relative overflow-hidden rounded-[var(--radius-lg)] bg-linen", className)}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {!ready && !failed && <div className="skeleton absolute inset-0 rounded-none" />}
      {failed && <div className="absolute inset-0 grid place-items-center text-[13px] text-ink-3">Map unavailable offline</div>}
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

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
