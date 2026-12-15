/**
 * Load maplibre-gl with its worker served from /public. MapLibre 6 finds its worker next to
 * its own module file, which a bundled Next.js chunk doesn't have, so without this no map renders.
 * The copy in public/ is made by scripts/copy-maplibre-worker.mjs before every build.
 */
let ready: Promise<typeof import("maplibre-gl")> | null = null;
export function loadMaplibre() {
  ready ??= import("maplibre-gl").then((lib) => {
    const v = lib.getVersion();
    lib.setWorkerUrl(`/maplibre-gl-worker.mjs${v ? `?v=${v}` : ""}`);
    return lib;
  });
  return ready;
}
