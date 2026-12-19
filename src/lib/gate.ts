export const PASS_COOKIE = "wm_pass";

/** The cookie holds a hash of the passcode, never the code itself. Works in the edge runtime. */
export async function passToken(pass: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`wedding-music:${pass.trim().toLowerCase()}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
