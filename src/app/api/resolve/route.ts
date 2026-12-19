import { cached, country, fail, itunesSearch } from "@/lib/server";
import { norm } from "@/lib/model";

/** Finds the Apple Music version of a song found elsewhere (a suggestion from Deezer or Last.fm). */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const artist = (sp.get("artist") ?? "").slice(0, 120), title = (sp.get("title") ?? "").slice(0, 160);
  if (!artist || !title) return fail("artist and title are required", 400);
  try {
    const res = await itunesSearch(`${artist} ${title}`, country(sp.get("cc")), 8);
    const nt = norm(title), na = norm(artist);
    const best =
      res.find((t) => norm(t.title) === nt && norm(t.artist).includes(na.split(" ")[0])) ??
      res.find((t) => norm(t.title).startsWith(nt) || nt.startsWith(norm(t.title))) ??
      null;
    return cached({ track: best }, 3600 * 24);
  } catch (e) {
    return fail(String(e));
  }
}
