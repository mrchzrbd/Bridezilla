import { cached, country, fail, getJson, itunesLookup } from "@/lib/server";
import type { Track } from "@/lib/model";

interface Feed { feed: { results: { id: string; name: string; artistName: string; artworkUrl100: string; url: string }[] } }

/** Apple Music "most played" chart for a storefront, with previews filled in. */
export async function GET(req: Request) {
  const cc = country(new URL(req.url).searchParams.get("cc"));
  const hosts = ["https://rss.marketingtools.apple.com", "https://rss.applemarketingtools.com"];
  let feed: Feed | null = null;
  for (const h of hosts) {
    try {
      feed = await getJson<Feed>(`${h}/api/v2/${cc}/music/most-played/50/songs.json`, 3600 * 6);
      break;
    } catch {
      /* try the other host */
    }
  }
  if (!feed) return fail(`No Apple Music chart for "${cc}" right now`);
  const rows = feed.feed.results;
  let full: Track[] = [];
  try {
    full = await itunesLookup(rows.map((r) => r.id), cc);
  } catch {
    /* previews are a bonus */
  }
  const by = Object.fromEntries(full.map((t) => [t.appleId, t]));
  const tracks: Track[] = rows.map(
    (r) =>
      by[r.id] ?? {
        key: `am:${r.id}`,
        appleId: r.id,
        title: r.name,
        artist: r.artistName,
        artwork: r.artworkUrl100?.replace(/\/\d+x\d+bb\./, "/300x300bb."),
        url: r.url,
      },
  );
  return cached({ tracks }, 3600 * 6);
}
