"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import { loadMaplibre } from "@/lib/maplibre";
import { CDG, greatCircle } from "./ExploreMap";

export interface GlobePoint {
  id: string;
  lat: number;
  lon: number;
  /** 0 avoid, 1 fine, 2 ideal, for the month on show */
  level: 0 | 1 | 2;
  /** label shown beside the dot when big enough */
  label: string;
}

const COLOR = ["#a9a59a", "#d4a64a", "#3f6b35"];

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * A spinning 3D globe: Paris glowing at the centre of flight lines, one dot per place,
 * coloured by how good the month is. Drag to spin, scroll to zoom, hover for details.
 */
export function Globe({
  points,
  active,
  onHover,
  onPick,
  spin = true,
  className,
}: {
  points: GlobePoint[];
  active: string | null;
  onHover: (id: string | null, at?: { x: number; y: number }) => void;
  onPick: (id: string) => void;
  spin?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const cb = useRef({ onHover, onPick, points });
  cb.current = { onHover, onPick, points };
  const touched = useRef(false);

  useEffect(() => {
    if (!hasWebGL()) {
      setFailed(true);
      return;
    }
    let cancelled = false;
    let raf = 0;
    loadMaplibre()
      .then((lib) => {
        if (cancelled || !box.current) return;
        const m = new lib.Map({
          container: box.current,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: [12, 30],
          zoom: 1.8,
          minZoom: 0.8,
          maxZoom: 6,
          attributionControl: { compact: true },
          pitchWithRotate: false,
        });
        map.current = m;
        const ro = new ResizeObserver(() => m.resize());
        ro.observe(box.current);
        m.once("remove", () => ro.disconnect());
        m.on("style.load", () => m.setProjection({ type: "globe" }));
        m.on("load", () => {
          if (cancelled) return;
          m.addSource("routes", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          m.addSource("active", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          m.addSource("dots", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          m.addSource("paris", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [CDG[1], CDG[0]] } } });
          m.addLayer({ id: "routes", type: "line", source: "routes", paint: { "line-color": ["get", "c"], "line-width": 1, "line-opacity": 0.35 } });
          m.addLayer({ id: "active-glow", type: "line", source: "active", paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.85 }, layout: { "line-cap": "round" } });
          m.addLayer({ id: "active", type: "line", source: "active", paint: { "line-color": "#c2643c", "line-width": 3 }, layout: { "line-cap": "round" } });
          m.addLayer({ id: "dots-halo", type: "circle", source: "dots", paint: { "circle-radius": ["case", ["get", "on"], 14, 0], "circle-color": ["get", "c"], "circle-opacity": 0.25 } });
          m.addLayer({
            id: "dots",
            type: "circle",
            source: "dots",
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, ["+", 3, ["*", 1.6, ["get", "l"]]], 4, ["+", 6, ["*", 2, ["get", "l"]]]],
              "circle-color": ["get", "c"],
              "circle-stroke-color": "#ffffff",
              "circle-stroke-width": 1.5,
              "circle-color-transition": { duration: 500 },
              "circle-radius-transition": { duration: 500 },
            },
          });
          m.addLayer({ id: "paris-halo", type: "circle", source: "paris", paint: { "circle-radius": 16, "circle-color": "#1f211c", "circle-opacity": 0.15 } });
          m.addLayer({ id: "paris", type: "circle", source: "paris", paint: { "circle-radius": 6, "circle-color": "#1f211c", "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
          m.on("mousemove", "dots", (e) => {
            m.getCanvas().style.cursor = "pointer";
            const f = e.features?.[0];
            if (f) cb.current.onHover(String(f.properties.id), { x: e.point.x, y: e.point.y });
          });
          m.on("mouseleave", "dots", () => {
            m.getCanvas().style.cursor = "";
            cb.current.onHover(null);
          });
          m.on("click", "dots", (e) => {
            const f = e.features?.[0];
            if (f) cb.current.onPick(String(f.properties.id));
          });
          setReady(true);
        });
        // gentle spin until someone touches the globe
        const stop = () => (touched.current = true);
        m.on("mousedown", stop);
        m.on("touchstart", stop);
        m.on("wheel", stop);
        let last = performance.now();
        const tick = (t: number) => {
          const dt = t - last;
          last = t;
          if (spin && !touched.current && m.loaded() && !m.isMoving()) {
            const c = m.getCenter();
            m.setCenter([c.lng - dt * 0.004, c.lat]);
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        m.on("error", (e: { error?: { message?: string } }) => {
          if (String(e.error?.message ?? "").includes("style")) setFailed(true);
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // data: dots and a route to every place that is good this month
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    (m.getSource("dots") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: points.map((p) => ({ type: "Feature", properties: { id: p.id, l: p.level, c: COLOR[p.level], on: p.id === active }, geometry: { type: "Point", coordinates: [p.lon, p.lat] } })),
    });
    (m.getSource("routes") as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: points.filter((p) => p.level === 2).map((p) => ({ type: "Feature", properties: { c: COLOR[2] }, geometry: { type: "LineString", coordinates: greatCircle(CDG, [p.lat, p.lon], 48) } })),
    });
  }, [points, ready, active]);

  // the active place: a bright flight line
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const p = active ? cb.current.points.find((x) => x.id === active) : null;
    (m.getSource("active") as GeoJSONSource).setData(
      p ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: greatCircle(CDG, [p.lat, p.lon]) } } : { type: "FeatureCollection", features: [] },
    );
  }, [active, ready]);

  /** fly the globe to a place (used by lists beside it) */
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !active) return;
    const p = cb.current.points.find((x) => x.id === active);
    if (!p) return;
    const b = m.getBounds();
    if (!b.contains([p.lon, p.lat])) {
      touched.current = true;
      m.easeTo({ center: [p.lon, Math.max(-40, Math.min(55, p.lat))], duration: 900 });
    }
  }, [active, ready]);

  return (
    <div className={className} style={{ position: "relative", overflow: "hidden" }}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {!ready && !failed && <div className="absolute inset-0 grid place-items-center"><div className="h-[70%] aspect-square animate-pulse rounded-full bg-[radial-gradient(circle_at_35%_35%,#eef2ec,#d5dfd8)]" /></div>}
      {failed && <GlobeFallback points={points} active={active} onHover={onHover} onPick={onPick} />}
    </div>
  );
}

/** Without WebGL: an orthographic globe drawn in SVG, still draggable. */
function GlobeFallback({ points, active, onHover, onPick }: { points: GlobePoint[]; active: string | null; onHover: (id: string | null, at?: { x: number; y: number }) => void; onPick: (id: string) => void }) {
  const [rot, setRot] = useState(-12);
  const [land, setLand] = useState<string>("");
  const drag = useRef<{ x: number; r: number } | null>(null);
  useEffect(() => {
    import("@/data/worldLand").then((m) => setLand(m.LAND_PATH));
    const t = setInterval(() => !drag.current && setRot((r) => r + 0.25), 50);
    return () => clearInterval(t);
  }, []);
  const R = 200, lat0 = 25 * (Math.PI / 180);
  const proj = (lat: number, lon: number) => {
    const φ = (lat * Math.PI) / 180, λ = ((lon + rot) * Math.PI) / 180;
    const x = Math.cos(φ) * Math.sin(λ);
    const y = Math.cos(lat0) * Math.sin(φ) - Math.sin(lat0) * Math.cos(φ) * Math.cos(λ);
    const z = Math.sin(lat0) * Math.sin(φ) + Math.cos(lat0) * Math.cos(φ) * Math.cos(λ);
    return { x: 220 + R * x, y: 220 - R * y, vis: z > 0 };
  };
  // re-project the equirectangular land path point by point
  const landPath = land
    ? land
        .split("Z")
        .map((ring) => {
          let out = "", pen = false;
          for (const m of ring.matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)) {
            const p = proj(90 - Number(m[2]), Number(m[1]) - 180);
            if (!p.vis) {
              pen = false;
              continue;
            }
            out += `${pen ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
            pen = true;
          }
          return out;
        })
        .join("")
    : "";
  const paris = proj(CDG[0], CDG[1]);
  const act = active ? points.find((p) => p.id === active) : null;
  const arc = act
    ? greatCircle(CDG, [act.lat, act.lon], 64)
        .map(([lo, la]) => proj(la, lo))
        .filter((p) => p.vis)
        .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join("")
    : "";
  return (
    <svg
      viewBox="0 0 440 440"
      className="absolute inset-0 m-auto h-full max-h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, r: rot };
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => drag.current && setRot(drag.current.r + (e.clientX - drag.current.x) * 0.4)}
      onPointerUp={() => (drag.current = null)}
      role="img"
      aria-label="Globe"
    >
      <defs>
        <radialGradient id="sea" cx="38%" cy="35%">
          <stop offset="0" stopColor="#eef3f0" />
          <stop offset="1" stopColor="#cfdcd6" />
        </radialGradient>
      </defs>
      <circle cx="220" cy="220" r={R + 10} fill="#dfe8e2" opacity=".35" />
      <circle cx="220" cy="220" r={R} fill="url(#sea)" />
      <path d={landPath} fill="#f8f6f0" stroke="#c4ccc0" strokeWidth=".5" />
      {arc && <path d={arc} fill="none" stroke="#c2643c" strokeWidth="2.4" strokeLinecap="round" />}
      {points.map((p) => {
        const q = proj(p.lat, p.lon);
        if (!q.vis) return null;
        return (
          <circle
            key={p.id}
            cx={q.x}
            cy={q.y}
            r={p.id === active ? 7 : 2.5 + p.level * 1.3}
            fill={COLOR[p.level]}
            stroke="#fff"
            strokeWidth="1"
            className="cursor-pointer transition-all duration-300"
            onPointerEnter={(e) => onHover(p.id, { x: (e.nativeEvent as PointerEvent).offsetX, y: (e.nativeEvent as PointerEvent).offsetY })}
            onPointerLeave={() => onHover(null)}
            onClick={() => onPick(p.id)}
          />
        );
      })}
      {paris.vis && <circle cx={paris.x} cy={paris.y} r="5" fill="#1f211c" stroke="#fff" strokeWidth="2" />}
    </svg>
  );
}
