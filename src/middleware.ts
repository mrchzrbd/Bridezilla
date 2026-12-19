import { NextResponse, type NextRequest } from "next/server";
import { PASS_COOKIE, passToken } from "@/lib/gate";

/** Optional share code: set MUSIC_PASSCODE on Vercel and everyone types it once. */
export async function middleware(req: NextRequest) {
  const pass = process.env.MUSIC_PASSCODE;
  if (!pass) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname === "/join" || pathname === "/api/join") return NextResponse.next();
  if (req.cookies.get(PASS_COOKIE)?.value === (await passToken(pass))) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "locked" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/join";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/|icon.svg|favicon.ico|manifest.webmanifest|og.png).*)"] };
