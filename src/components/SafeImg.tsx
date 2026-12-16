"use client";

import { useState, type ReactNode } from "react";
import { cx } from "./ui";

/** Wikimedia Commons file at a standard thumbnail width (others answer 400). */
export function commonsUrl(file: string, w: 330 | 500 | 960 = 500) {
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${w}`;
}

/** The same picture through a free image cache, for when Wikimedia throttles a page that loads many photos. */
export function viaCache(url: string, w = 500) {
  return `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${w}&output=jpg&q=78`;
}

/** Commons file: direct first, then the cache. */
export function commonsSrcs(file: string | null | undefined, w: 330 | 500 | 960 = 500) {
  if (!file || /\.(svg|tiff?|pdf|webm|ogv)$/i.test(file)) return [];
  const u = commonsUrl(file, w);
  return [u, viaCache(u, w)];
}

/**
 * Image with a fallback chain. If every source fails it shows `fallback`
 * (or a soft tinted block), never a broken-image icon or an empty strip.
 */
export function SafeImg({
  srcs,
  alt,
  className,
  imgClassName,
  fallback,
}: {
  srcs: (string | null | undefined)[];
  alt: string;
  className?: string;
  imgClassName?: string;
  fallback?: ReactNode;
}) {
  const list = srcs.filter(Boolean) as string[];
  const [i, setI] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const src = list[i];
  return (
    <span className={cx("relative block overflow-hidden bg-linen", className)}>
      {!src ? (
        fallback ?? <span className="bg-grain-sage absolute inset-0 opacity-80" />
      ) : (
        <>
          {!loaded && <span className="skeleton absolute inset-0 rounded-none" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={src}
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              // a 1×1 tracker or an error picture counts as a failure
              if ((e.currentTarget as HTMLImageElement).naturalWidth < 40) { setLoaded(false); setI((n) => n + 1); }
              else setLoaded(true);
            }}
            onError={() => { setLoaded(false); setI((n) => n + 1); }}
            className={cx("absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-500", imgClassName)}
            style={{ opacity: loaded ? 1 : 0 }}
          />
        </>
      )}
    </span>
  );
}
