import { NextResponse } from "next/server";
import { getJson } from "@/lib/server";
import { norm, type Lang, type Track } from "@/lib/model";

/**
 * Smart suggestions, Spotify-style: start from the songs the team already picked,
 * walk to similar artists (Deezer's graph, no key) and similar tracks (Last.fm, if
 * LASTFM_API_KEY is set), then score what comes back by how many picks point at it.
 */
export const maxDuration = 30;

interface Seed { artist: string; title: string; lang: Lang; weight?: number }
interface DzTrack { id: number; title: string; duration: number; preview: string; rank: number; explicit_lyrics?: boolean; artist: { id: number; name: string }; album: { title: string; cover_medium: string } }
interface Cand { track: Track; score: number; because: Set<string>; lang: Lang; votes: number }

const DZ = "https://api.deezer.com";
const DAY = 86400;

async function dz<T>(path: string): Promise<T | null> {
  try {
    const j = await getJson<T & { error?: unknown }>(`${DZ}${path}`, DAY);
    return j.error ? null : j;
  } catch {
    return null;
  }
}

const toTrack = (t: DzTrack): Track => ({
  key: `dz:${t.id}`,
  title: t.title,
  artist: t.artist.name,
  album: t.album?.title,
  artwork: t.album?.cover_medium,
  preview: t.preview || undefined,
  durationMs: t.duration ? t.duration * 1000 : undefined,
  explicit: t.explicit_lyrics,
});

async function pool<T, R>(xs: T[], n: number, fn: (x: T) => Promise<R>) {
  const out: R[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, xs.length) }, async () => {
      while (i < xs.length) {
        const k = i++;
        out[k] = await fn(xs[k]);
      }
    }),
  );
  return out;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { seeds?: Seed[]; exclude?: string[]; limit?: number } | null;
  const seeds = (body?.seeds ?? []).filter((s) => s.artist && s.title).slice(0, 8);
  if (!seeds.length) return NextResponse.json({ error: "Add a few songs first: suggestions grow from them." }, { status: 400 });
  const exclude = new Set((body?.exclude ?? []).map(norm));
  const seedArtists = new Set(seeds.map((s) => norm(s.artist)));
  const limit = Math.min(60, body?.limit ?? 36);
  const cands = new Map<string, Cand>();

  const add = (t: Track, pts: number, because: string, lang: Lang) => {
    const k = norm(t.title) + "|" + norm(t.artist);
    if (exclude.has(norm(t.title) + "|" + norm(t.artist)) || exclude.has(norm(t.title))) return;
    const c = cands.get(k);
    if (c) {
      c.score += pts;
      c.because.add(because);
      c.votes++;
      if (!c.track.preview && t.preview) c.track = t;
    } else cands.set(k, { track: t, score: pts, because: new Set([because]), lang, votes: 1 });
  };

  // 1) Deezer: related artists' top songs, plus a little of the seed artist itself
  const artistIds = new Map<string, number | null>();
  await pool(seeds.slice(0, 6), 3, async (s) => {
    const key = norm(s.artist);
    if (!artistIds.has(key)) {
      const a = await dz<{ data: { id: number; name: string }[] }>(`/search/artist?q=${encodeURIComponent(s.artist)}&limit=1`);
      artistIds.set(key, a?.data?.[0]?.id ?? null);
    }
    const id = artistIds.get(key);
    if (!id) return;
    const w = s.weight ?? 1;
    const [rel, own] = await Promise.all([
      dz<{ data: { id: number; name: string }[] }>(`/artist/${id}/related?limit=6`),
      dz<{ data: DzTrack[] }>(`/artist/${id}/top?limit=4`),
    ]);
    own?.data?.forEach((t, i) => add(toTrack(t), w * 0.6 * (1 - i * 0.1), `More from ${s.artist}`, s.lang));
    const related = (rel?.data ?? []).slice(0, 4);
    await pool(related, 2, async (r) => {
      const top = await dz<{ data: DzTrack[] }>(`/artist/${r.id}/top?limit=3`);
      const ri = related.indexOf(r);
      top?.data?.forEach((t, i) => add(toTrack(t), w * (1 - ri * 0.12) * (1 - i * 0.15), `Because of ${s.title}`, s.lang));
    });
  });

  // 2) Last.fm similar tracks (optional, track-level, very good for "songs like this one")
  const lf = process.env.LASTFM_API_KEY;
  if (lf) {
    await pool(seeds.slice(0, 8), 4, async (s) => {
      try {
        const j = await getJson<{ similartracks?: { track: { name: string; match: number; artist: { name: string } }[] } }>(
          `https://ws.audioscrobbler.com/2.0/?method=track.getsimilar&artist=${encodeURIComponent(s.artist)}&track=${encodeURIComponent(s.title)}&autocorrect=1&limit=15&api_key=${lf}&format=json`,
          DAY,
        );
        (j.similartracks?.track ?? []).forEach((t) =>
          add({ key: `lf:${norm(t.artist.name)}|${norm(t.name)}`, title: t.name, artist: t.artist.name }, (s.weight ?? 1) * (0.6 + t.match * 1.2), `Like ${s.title}`, s.lang),
        );
      } catch {
        /* Last.fm is a bonus */
      }
    });
  }

  // rank: score, then spread artists (max 2 each), seed artists' own songs pushed down a bit
  const ranked = [...cands.values()].sort((a, b) => b.score - a.score);
  const perArtist = new Map<string, number>();
  const picked: Cand[] = [];
  for (const c of ranked) {
    const a = norm(c.track.artist);
    const n = perArtist.get(a) ?? 0;
    if (n >= (seedArtists.has(a) ? 1 : 2)) continue;
    perArtist.set(a, n + 1);
    picked.push(c);
    if (picked.length >= limit) break;
  }

  // Last.fm-only rows have no artwork or preview: fill them from Deezer
  await pool(
    picked.filter((c) => !c.track.preview),
    4,
    async (c) => {
      const s = await dz<{ data: DzTrack[] }>(`/search?q=${encodeURIComponent(`artist:"${c.track.artist}" track:"${c.track.title}"`)}&limit=1`);
      if (s?.data?.[0]) c.track = toTrack(s.data[0]);
    },
  );

  return NextResponse.json(
    {
      sources: ["Deezer", ...(lf ? ["Last.fm"] : [])],
      suggestions: picked.map((c) => ({ track: c.track, lang: c.lang, because: [...c.because].slice(0, 2), strength: Math.round(c.score * 10) / 10, votes: c.votes })),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
