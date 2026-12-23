"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isSoundOn, playSound, setSoundOn, subscribeToSound, unlockSound } from "@/lib/sound";

/** Lets any tap or key press on the page wake the audio up. Renders nothing. */
export function SoundUnlock() {
  useEffect(() => {
    const events = ["pointerup", "keydown"] as const;
    for (const event of events) window.addEventListener(event, unlockSound, true);
    return () => {
      for (const event of events) window.removeEventListener(event, unlockSound, true);
    };
  }, []);
  return null;
}

/** The speaker beside the globe. Turning it on plays a tap, so you know it worked. */
export function SoundToggle() {
  const on = useSyncExternalStore(subscribeToSound, isSoundOn, () => true);
  return (
    <button
      type="button"
      className="sound-toggle"
      aria-label="Sound effects"
      aria-pressed={on}
      onClick={() => {
        setSoundOn(!on);
        if (!on) playSound("stamp");
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
        {on ? <path d="M15.5 9.3a4 4 0 0 1 0 5.4M18 6.8a7.5 7.5 0 0 1 0 10.4" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
      </svg>
    </button>
  );
}
