"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

/** Only shown when the site has a share code (MUSIC_PASSCODE). */
export default function Join() {
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    setBusy(false);
    if (!r.ok) {
      setErr((await r.json().catch(() => ({}))).error ?? "That didn't work");
      return;
    }
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  };
  return (
    <div className="grid min-h-svh place-items-center bg-grain-sage px-4">
      <form onSubmit={go} className="w-full max-w-[400px] rounded-[var(--radius-xl)] bg-ivory p-7 shadow-[var(--shadow-3)]" style={{ animation: "modal-in 400ms var(--ease-out) both" }}>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-sage-700 text-ivory">
          <Icon name="lock" size={19} />
        </span>
        <h1 className="display mt-4 text-[30px] leading-tight">The wedding music</h1>
        <p className="mt-1 text-[15.5px] text-ink-2">Type the code you were sent with the link.</p>
        <input className="field mt-5 !h-12 text-[17px] tracking-wide" autoFocus value={code} onChange={(e) => setCode(e.target.value)} aria-invalid={!!err} aria-label="Share code" autoComplete="off" />
        {err && <p className="mt-2 text-[14px] text-brick" style={{ animation: "shake 360ms" }}>{err}</p>}
        <button className="btn btn-primary mt-4 w-full" disabled={!code.trim() || busy}>
          {busy ? <span className="spinner" /> : "Open"}
        </button>
      </form>
    </div>
  );
}
