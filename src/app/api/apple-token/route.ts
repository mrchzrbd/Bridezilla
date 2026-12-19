import { createPrivateKey, sign } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * MusicKit developer token (optional). Needs an Apple Developer account:
 * APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY (the .p8 file's text).
 * With it the app can play full songs for Apple Music subscribers and save sets as playlists.
 */
export const dynamic = "force-dynamic";
let memo: { token: string; exp: number } | null = null;

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export async function GET() {
  const team = process.env.APPLE_TEAM_ID, kid = process.env.APPLE_KEY_ID, p8 = process.env.APPLE_PRIVATE_KEY;
  if (!team || !kid || !p8) return NextResponse.json({ token: null });
  const now = Math.floor(Date.now() / 1000);
  if (!memo || memo.exp - now < 3600) {
    const exp = now + 60 * 60 * 24 * 30;
    const head = b64(JSON.stringify({ alg: "ES256", kid }));
    const body = b64(JSON.stringify({ iss: team, iat: now, exp }));
    const key = createPrivateKey(p8.replace(/\\n/g, "\n"));
    const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" });
    memo = { token: `${head}.${body}.${b64(sig)}`, exp };
  }
  return NextResponse.json({ token: memo.token }, { headers: { "cache-control": "private, max-age=3600" } });
}
