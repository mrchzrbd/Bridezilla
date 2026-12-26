"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";

/**
 * Marc's backstage page (not linked anywhere): re-wraps the gift so the couple
 * gets the full reveal on Christmas Day, with his setup and nothing else.
 */
export default function Wrap() {
  const { rewrap, guest, leaveGuest } = useStore();
  const [sure, setSure] = useState(false);
  const [done, setDone] = useState(false);
  if (guest) {
    // a guest's store isn't the couple's: re-wrapping from here would do nothing for the gift
    return (
      <div className="mx-auto max-w-md py-16">
        <p className="display text-[28px]">You're in guest mode</p>
        <p className="mt-2 text-[16px] text-ink-3">Leave it first, then open this page again.</p>
        <button className="btn btn-secondary mt-5" onClick={leaveGuest}>Leave guest mode</button>
      </div>
    );
  }
  if (done) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="display text-[28px]">Wrapped again 🎁</p>
        <p className="mt-2 text-[16px] text-ink-3">The gift is back to your setup and unopened. Close this tab; the next visit starts with the reveal.</p>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md py-16">
      <p className="eyebrow">For Marc only</p>
      <h1 className="display mt-1 text-[34px] leading-tight">Re-wrap the gift</h1>
      <p className="mt-3 text-[16px] text-ink-2">
        This erases every test you did (hearts, swipes, plans, settings) on both phones and puts back the setup from the code, unopened. Do it right before you send the link.
      </p>
      <label className="mt-6 flex items-center gap-3 text-[15.5px]">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> I understand everything will be erased
      </label>
      <button className="btn btn-accent btn-lg mt-5" disabled={!sure} onClick={() => { rewrap(); setDone(true); }}>
        <Icon name="gift" /> Re-wrap it
      </button>
    </div>
  );
}
