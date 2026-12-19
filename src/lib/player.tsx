"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Track } from "./model";
import { musicKit } from "./musickit";

/**
 * One player for the whole app. Plays the 30-second Apple Music previews for
 * everyone; with Apple Music connected (MusicKit), plays the full song.
 */
interface P {
  queue: Track[];
  index: number;
  current: Track | null;
  playing: boolean;
  progress: number; // 0..1
  time: number; // seconds
  length: number; // seconds
  full: boolean; // full songs via Apple Music
  play: (tracks: Track[], start?: number, label?: string) => void;
  toggle: (t?: Track) => void;
  next: () => void;
  prev: () => void;
  seek: (f: number) => void;
  stop: () => void;
  label: string;
  isCurrent: (t: Track) => boolean;
  connectApple: () => Promise<boolean>;
}

const C = createContext<P | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(30);
  const [label, setLabel] = useState("");
  const [full, setFull] = useState(false);
  const current = queue[index] ?? null;
  const ref = useRef({ queue, index });
  ref.current = { queue, index };

  useEffect(() => {
    const a = new Audio();
    a.preload = "none";
    audio.current = a;
    const tick = () => {
      setTime(a.currentTime);
      if (Number.isFinite(a.duration)) setLength(a.duration);
    };
    const end = () => {
      const { queue: q, index: i } = ref.current;
      if (i + 1 < q.length) setIndex(i + 1);
      else setPlaying(false);
    };
    a.addEventListener("timeupdate", tick);
    a.addEventListener("ended", end);
    a.addEventListener("pause", () => setPlaying(!a.paused));
    a.addEventListener("play", () => setPlaying(true));
    // with Apple Music already connected on this browser, use it straight away
    musicKit().then((mk) => mk?.isAuthorized && setFull(true));
    return () => {
      a.pause();
      a.removeEventListener("timeupdate", tick);
      a.removeEventListener("ended", end);
    };
  }, []);

  // MusicKit progress + auto-advance
  useEffect(() => {
    if (!full) return;
    let off = () => {};
    musicKit().then((mk) => {
      if (!mk) return;
      const t = () => {
        setTime(mk.currentPlaybackTime ?? 0);
        setLength(mk.currentPlaybackDuration || 1);
      };
      const st = () => {
        const s = mk.playbackState; // 2 playing, 3 paused, 10 completed
        setPlaying(s === 2);
        if (s === 10 || s === 5) {
          const { queue: q, index: i } = ref.current;
          if (i + 1 < q.length) setIndex(i + 1);
        }
      };
      mk.addEventListener("playbackTimeDidChange", t);
      mk.addEventListener("playbackStateDidChange", st);
      off = () => {
        mk.removeEventListener("playbackTimeDidChange", t);
        mk.removeEventListener("playbackStateDidChange", st);
      };
    });
    return () => off();
  }, [full]);

  // load whatever is current
  useEffect(() => {
    const a = audio.current;
    if (!a || !current) return;
    let cancelled = false;
    (async () => {
      if (full && current.appleId) {
        a.pause();
        const mk = await musicKit();
        if (!mk || cancelled) return;
        await mk.setQueue({ song: current.appleId, startPlaying: true }).catch(() => {});
        return;
      }
      if (full) (await musicKit())?.pause?.();
      if (!current.preview) {
        // nothing to play: skip ahead
        const { queue: q, index: i } = ref.current;
        if (i + 1 < q.length) setIndex(i + 1);
        else setPlaying(false);
        return;
      }
      if (a.src !== current.preview) {
        a.src = current.preview;
        setTime(0);
        setLength(30);
      }
      a.play().catch(() => setPlaying(false));
    })();
    return () => {
      cancelled = true;
    };
  }, [current, full]);

  const play = useCallback((tracks: Track[], start = 0, l = "") => {
    setQueue(tracks);
    setIndex(start);
    setLabel(l);
    setPlaying(true);
  }, []);

  const toggle = useCallback(
    async (t?: Track) => {
      const a = audio.current;
      if (t && t.key !== current?.key) return play([t], 0, "");
      if (full && current?.appleId) {
        const mk = await musicKit();
        if (mk?.playbackState === 2) mk.pause();
        else mk?.play();
        return;
      }
      if (!a) return;
      if (a.paused) a.play().catch(() => {});
      else a.pause();
    },
    [current, full, play],
  );

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, ref.current.queue.length - 1)), []);
  const prev = useCallback(() => {
    const a = audio.current;
    if (a && a.currentTime > 3) a.currentTime = 0;
    else setIndex((i) => Math.max(0, i - 1));
  }, []);
  const seek = useCallback(
    async (f: number) => {
      if (full && current?.appleId) {
        const mk = await musicKit();
        mk?.seekToTime(f * (mk.currentPlaybackDuration || 0));
        return;
      }
      const a = audio.current;
      if (a && Number.isFinite(a.duration)) a.currentTime = f * a.duration;
    },
    [full, current],
  );
  const stop = useCallback(() => {
    audio.current?.pause();
    musicKit().then((mk) => mk?.pause?.());
    setQueue([]);
    setPlaying(false);
  }, []);

  const connectApple = useCallback(async () => {
    const mk = await musicKit();
    if (!mk) return false;
    try {
      await mk.authorize();
      setFull(!!mk.isAuthorized);
      return !!mk.isAuthorized;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<P>(
    () => ({
      queue,
      index,
      current,
      playing,
      time,
      length,
      progress: length ? Math.min(1, time / length) : 0,
      full,
      play,
      toggle,
      next,
      prev,
      seek,
      stop,
      label,
      isCurrent: (t: Track) => current?.key === t.key,
      connectApple,
    }),
    [queue, index, current, playing, time, length, full, play, toggle, next, prev, seek, stop, label, connectApple],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function usePlayer() {
  const c = useContext(C);
  if (!c) throw new Error("usePlayer outside PlayerProvider");
  return c;
}
