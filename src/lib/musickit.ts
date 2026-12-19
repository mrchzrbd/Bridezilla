"use client";

/* Optional Apple MusicKit: full-length playback for subscribers and saving sets as playlists. */

/* eslint-disable @typescript-eslint/no-explicit-any */
type MK = any;
let loading: Promise<MK | null> | null = null;

export function musicKit(): Promise<MK | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (loading) return loading;
  loading = (async () => {
    const r = await fetch("/api/apple-token").then((x) => x.json()).catch(() => ({ token: null }));
    if (!r.token) return null;
    await new Promise<void>((res, rej) => {
      if ((window as any).MusicKit) return res();
      document.addEventListener("musickitloaded", () => res(), { once: true });
      const s = document.createElement("script");
      s.src = "https://js-cdn.music.apple.com/musickit/v3/musickit.js";
      s.async = true;
      s.onerror = () => rej(new Error("MusicKit didn't load"));
      document.head.appendChild(s);
    });
    const MusicKit = (window as any).MusicKit;
    await MusicKit.configure({ developerToken: r.token, app: { name: "Wedding music", build: "1.0" } });
    return MusicKit.getInstance();
  })().catch(() => null);
  return loading;
}

export async function appleConfigured() {
  return !!(await musicKit());
}

/** Creates a playlist in the signed-in person's Apple Music library. */
export async function savePlaylist(name: string, description: string, appleIds: string[]) {
  const mk = await musicKit();
  if (!mk) throw new Error("Apple Music isn't set up on this site yet");
  if (!mk.isAuthorized) await mk.authorize();
  const r = await fetch("https://api.music.apple.com/v1/me/library/playlists", {
    method: "POST",
    headers: { Authorization: `Bearer ${mk.developerToken}`, "Music-User-Token": mk.musicUserToken, "content-type": "application/json" },
    body: JSON.stringify({
      attributes: { name, description },
      relationships: { tracks: { data: appleIds.map((id) => ({ id, type: "songs" })) } },
    }),
  });
  if (!r.ok) throw new Error(`Apple Music said ${r.status}`);
}
