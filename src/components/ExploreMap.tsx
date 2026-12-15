"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import dynamic from "next/dynamic";
import { cx } from "./ui";
import { loadMaplibre } from "@/lib/maplibre";

const LiteMap = dynamic(() => import("./ExploreLiteMap"), { ssr: false });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Paris-Charles de Gaulle: every distance and flight line starts here. */
export const CDG: [number, number] = [49.0097, 2.5479];

export interface ExplorePin {
  id: string;
  lat: number;
  lon: number;
  /** short text on the pin, such as a price */
  tag: string;
  name: string;
  color: string;
  dim?: boolean;
}

const rad = (x: number) => (x * Math.PI) / 180;
const deg = (x: number) => (x * 180) / Math.PI;

/** Points along the great circle from a to b, with longitudes unwrapped so the line never jumps across the map. */
export function greatCircle(a: [number, number], b: [number, number], n = 96): [number, number][] {
  const [la1, lo1, la2, lo2] = [rad(a[0]), rad(a[1]), rad(b[0]), rad(b[1])];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2));
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const A = Math.sin((1 - f) * d) / Math.sin(d || 1e-9), B = Math.sin(f * d) / Math.sin(d || 1e-9);
    const x = A * Math.cos(la1) * Math.cos(lo1) + B * Math.cos(la2) * Math.cos(lo2);
    const y = A * Math.cos(la1) * Math.sin(lo1) + B * Math.cos(la2) * Math.sin(lo2);
    const z = A * Math.sin(la1) + B * Math.sin(la2);
    out.push([deg(Math.atan2(y, x)), deg(Math.atan2(z, Math.sqrt(x * x + y * y)))]);
  }
  return unwrap(out);
}

/** A circle of `km` around a point, as a closed line. */
export function geoCircle(c: [number, number], km: number, n = 128): [number, number][] {
  const out: [number, number][] = [];
  const dr = km / 6371, la = rad(c[0]), lo = rad(c[1]);
  for (let i = 0; i <= n; i++) {
    const br = (i / n) * 2 * Math.PI;
    const la2 = Math.asin(Math.sin(la) * Math.cos(dr) + Math.cos(la) * Math.sin(dr) * Math.cos(br));
    const lo2 = lo + Math.atan2(Math.sin(br) * Math.sin(dr) * Math.cos(la), Math.cos(dr) - Math.sin(la) * Math.sin(la2));
    out.push([deg(lo2), deg(la2)]);
  }
  return unwrap(out);
}

function unwrap(pts: [number, number][]) {
  for (let i = 1; i < pts.length; i++) {
    while (pts[i][0] - pts[i - 1][0] > 180) pts[i][0] -= 360;
    while (pts[i][0] - pts[i - 1][0] < -180) pts[i][0] += 360;
  }
  return pts;
}

export const RINGS = [1000, 3000, 6000, 10000, 15000];

/**
 * The Explore map: Paris at the centre of distance rings, a price pin per place,
 * and a flight line from Paris to whatever is hovered or picked.
 */
export function ExploreMap({
  pins,
  hover,
  selected,
  arcLabel,
  onHover,
  onSelect,
  onVisible,
  fitKey,
  className,
  overlay,
  ringLabel,
}: {
  pins: ExplorePin[];
  hover: string | null;
  selected: string | null;
  /** label for the flight line to the active place */
  arcLabel: (id: string) => string;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  /** called after every move with the ids in view */
  onVisible?: (ids: string[]) => void;
  /** change it to refit the map to the pins */
  fitKey: string;
  className?: string;
  overlay?: React.ReactNode;
  ringLabel: (km: number) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ml = useRef<typeof import("maplibre-gl") | null>(null);
  const markers = useRef(new Map<string, { mk: Marker; el: HTMLElement }>());
  const arcTag = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const cb = useRef({ onHover, onSelect, onVisible, arcLabel, pins });
  cb.current = { onHover, onSelect, onVisible, arcLabel, pins };

  // the map itself, once
  useEffect(() => {
    let cancelled = false;
    if (!hasWebGL()) {
      setFailed(true);
      return;
    }
    loadMaplibre()
      .then((lib) => {
        if (cancelled || !box.current) return;
        ml.current = lib;
        const m = new lib.Map({
          container: box.current,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: [30, 25],
          zoom: 1.2,
          minZoom: 0.6,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
        });
        m.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
        m.on("load", () => {
          if (cancelled) return;
          // distance rings around Paris
          m.addSource("rings", {
            type: "geojson",
            data: { type: "FeatureCollection", features: RINGS.map((km) => ({ type: "Feature", properties: { km }, geometry: { type: "LineString", coordinates: geoCircle(CDG, km) } })) },
          });
          m.addLayer({ id: "rings", type: "line", source: "rings", paint: { "line-color": "#6f7d5c", "line-width": 1.2, "line-opacity": 0.55, "line-dasharray": [3, 3] } });
          m.addSource("arc", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          m.addLayer({ id: "arc-glow", type: "line", source: "arc", paint: { "line-color": "#ffffff", "line-width": 6, "line-opacity": 0.8 } });
          m.addLayer({ id: "arc", type: "line", source: "arc", paint: { "line-color": "#c2643c", "line-width": 2.6 }, layout: { "line-cap": "round" } });
          RINGS.forEach((km) => {
            const p = geoCircle(CDG, km, 4)[2]; // due south
            const el = document.createElement("div");
            el.className = "ring-tag";
            el.textContent = ringLabelRef.current(km);
            new lib.Marker({ element: el, anchor: "top" }).setLngLat(p).addTo(m);
          });
          const home = document.createElement("div");
          home.className = "home-pin";
          home.innerHTML = `<span class="home-dot"></span><span class="home-label">Paris</span>`;
          new lib.Marker({ element: home, anchor: "center" }).setLngLat([CDG[1], CDG[0]]).addTo(m);
          setReady(true);
        });
        m.on("moveend", () => {
          const f = cb.current.onVisible;
          if (!f) return;
          const b = m.getBounds();
          f(cb.current.pins.filter((p) => b.contains([p.lon, p.lat]) || b.contains([p.lon + 360, p.lat]) || b.contains([p.lon - 360, p.lat])).map((p) => p.id));
        });
        m.on("error", (e: { error?: { message?: string } }) => {
          if (String(e.error?.message ?? "").includes("style")) {
            setFailed(true);
            m.remove();
            map.current = null;
          }
        });
        map.current = m;
        // the box can change size after the map starts (grid rows, panels opening): keep the canvas filling it
        const ro = new ResizeObserver(() => m.resize());
        ro.observe(box.current);
        m.once("remove", () => ro.disconnect());
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      markers.current.clear();
    };
  }, []);

  const ringLabelRef = useRef(ringLabel);
  ringLabelRef.current = ringLabel;

  // pins: create, update and remove in place so hover never flickers
  useEffect(() => {
    const m = map.current, lib = ml.current;
    if (!m || !lib || !ready) return;
    const seen = new Set<string>();
    for (const p of pins) {
      seen.add(p.id);
      let entry = markers.current.get(p.id);
      if (!entry) {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "xp-pin";
        el.addEventListener("mouseenter", () => cb.current.onHover(p.id));
        el.addEventListener("mouseleave", () => cb.current.onHover(null));
        el.addEventListener("focus", () => cb.current.onHover(p.id));
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          cb.current.onSelect(p.id);
        });
        entry = { el, mk: new lib.Marker({ element: el, anchor: "bottom" }).setLngLat([p.lon, p.lat]).addTo(m) };
        markers.current.set(p.id, entry);
      }
      entry.el.setAttribute("aria-label", `${p.name}, ${p.tag}`);
      entry.el.style.setProperty("--pin", p.color);
      entry.el.innerHTML = `<span class="xp-tag">${esc(p.tag)}</span><span class="xp-name">${esc(p.name)}</span>`;
      entry.el.classList.toggle("is-dim", !!p.dim);
    }
    for (const [id, e] of markers.current) if (!seen.has(id)) {
      e.mk.remove();
      markers.current.delete(id);
    }
  }, [pins, ready]);

  // hover and selection: lift the pin, draw the flight line
  useEffect(() => {
    const m = map.current, lib = ml.current;
    if (!m || !lib || !ready) return;
    const active = hover ?? selected;
    for (const [id, e] of markers.current) {
      e.el.classList.toggle("is-active", id === active);
      e.el.classList.toggle("is-selected", id === selected);
      e.el.style.zIndex = id === active ? "10" : id === selected ? "9" : "";
    }
    const src = m.getSource("arc") as GeoJSONSource | undefined;
    arcTag.current?.remove();
    arcTag.current = null;
    const p = active ? cb.current.pins.find((x) => x.id === active) : null;
    if (!src) return;
    if (!p) {
      src.setData({ type: "FeatureCollection", features: [] });
      return;
    }
    const line = greatCircle(CDG, [p.lat, p.lon]);
    src.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: line } });
    const el = document.createElement("div");
    el.className = "arc-tag";
    el.textContent = cb.current.arcLabel(p.id);
    arcTag.current = new lib.Marker({ element: el, anchor: "bottom", offset: [0, -6] }).setLngLat(line[Math.floor(line.length / 2)]).addTo(m);
  }, [hover, selected, ready]);

  // fit to the current results when the filters change
  useEffect(() => {
    const m = map.current, lib = ml.current;
    if (!m || !lib || !ready) return;
    const live = cb.current.pins.filter((p) => !p.dim);
    if (!live.length) return;
    const b = new lib.LngLatBounds();
    b.extend([CDG[1], CDG[0]]);
    live.forEach((p) => b.extend([p.lon, p.lat]));
    m.fitBounds(b, { padding: { top: 70, bottom: 40, left: 40, right: 40 }, maxZoom: 5, duration: 700 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, ready]);

  // fly to a picked place
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !selected) return;
    const p = cb.current.pins.find((x) => x.id === selected);
    if (p && !m.getBounds().contains([p.lon, p.lat])) m.easeTo({ center: [p.lon, p.lat], duration: 600 });
  }, [selected, ready]);

  return (
    <div className={cx("relative overflow-hidden bg-[#e9ede4]", className)}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {!ready && !failed && <div className="skeleton absolute inset-0 rounded-none" />}
      {failed && (
        <LiteMap pins={pins} hover={hover} selected={selected} arcLabel={arcLabel} onHover={onHover} onSelect={onSelect} onVisible={onVisible} fitKey={fitKey} ringLabel={ringLabel} />
      )}
      {overlay}
      <style>{`
        .xp-pin{display:flex;flex-direction:column;align-items:center;background:none;border:0;padding:0;cursor:pointer;transition:opacity .2s}
        .xp-tag{position:relative;font:700 11.5px/1 var(--font-sans);color:#fff;background:var(--pin);padding:5px 7px;border-radius:99px;box-shadow:0 1px 4px rgb(0 0 0/.28),0 0 0 2px #fff;white-space:nowrap;transition:transform .15s var(--ease-spring,ease)}
        .xp-tag:after{content:"";position:absolute;left:50%;bottom:-5px;margin-left:-4px;border:4px solid transparent;border-top-color:var(--pin);border-bottom:0}
        .xp-name{margin-top:6px;font:600 11px var(--font-sans);color:var(--color-ink);background:rgb(255 255 255/.94);padding:2px 7px;border-radius:99px;box-shadow:0 1px 3px rgb(0 0 0/.14);white-space:nowrap;opacity:0;transform:translateY(-3px);transition:opacity .15s,transform .15s;pointer-events:none;position:absolute;top:100%}
        .xp-pin:hover .xp-tag,.xp-pin.is-active .xp-tag{transform:scale(1.18) translateY(-2px)}
        .xp-pin.is-active .xp-name,.xp-pin.is-selected .xp-name,.xp-pin:focus-visible .xp-name{opacity:1;transform:none}
        .xp-pin.is-selected .xp-tag{background:var(--color-ink);box-shadow:0 0 0 2px #fff,0 0 0 4px var(--pin)}
        .xp-pin.is-dim{opacity:.28}
        .xp-pin.is-dim .xp-tag{background:#8a8f86}
        .home-pin{display:flex;align-items:center;gap:6px;pointer-events:none}
        .home-dot{width:14px;height:14px;border-radius:99px;background:var(--color-ink);box-shadow:0 0 0 3px #fff,0 0 0 7px rgb(31 33 28/.18)}
        .home-label{font:700 12px var(--font-sans);color:var(--color-ink);background:#fff;padding:2px 8px;border-radius:99px;box-shadow:0 1px 3px rgb(0 0 0/.16)}
        .ring-tag{font:600 10.5px var(--font-sans);color:#56623f;background:rgb(255 255 255/.85);padding:1px 6px;border-radius:99px;pointer-events:none}
        .arc-tag{font:700 12px var(--font-sans);color:#fff;background:#c2643c;padding:4px 9px;border-radius:99px;box-shadow:0 2px 8px rgb(0 0 0/.25);white-space:nowrap;pointer-events:none}
      `}</style>
    </div>
  );
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
