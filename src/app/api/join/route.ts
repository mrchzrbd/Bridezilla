import { NextResponse } from "next/server";
import { PASS_COOKIE, passToken } from "@/lib/gate";

export async function POST(req: Request) {
  const pass = process.env.MUSIC_PASSCODE;
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };
  if (!pass) return NextResponse.json({ ok: true });
  if (!code || code.trim().toLowerCase() !== pass.trim().toLowerCase()) return NextResponse.json({ error: "That code doesn't match" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PASS_COOKIE, await passToken(pass), { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 400 });
  return res;
}
