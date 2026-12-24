"use client";

import { useEffect, useRef, useState } from "react";
import { preloadTune, startTune, stopTune } from "@/lib/sound";
import type { SnowState } from "./Globe";
import { ShakeIcon } from "./ui";

/**
 * Press-and-hold progress, 0 to 1. Letting go early drops back to 0. The tune
 * starts with the hold and plays on through the reveal.
 */
export function useHold(onDone: () => void, durationMs = 1800) {
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef(onDone);

  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    preloadTune();
    return () => {
      stop();
      stopTune(0.6);
    };
  }, []);

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }

  function begin() {
    if (done || timer.current) return;
    startTune();
    const started = performance.now() - progress * durationMs;
    timer.current = setInterval(() => {
      const p = Math.min(1, (performance.now() - started) / durationMs);
      if (p >= 1) {
        stop();
        setProgress(1);
        setDone(true);
        doneRef.current();
      } else {
        setProgress(p);
      }
    }, 40);
  }

  function end() {
    if (done) return;
    if (!timer.current) return;
    stop();
    stopTune(0.4);
    setProgress(0);
  }

  const shaking = progress > 0 && !done;
  const snow: SnowState = done ? "settled" : shaking ? "storm" : "calm";
  return { progress, done, shaking, snow, begin, end };
}

export function HoldSlab({
  hold,
  label,
  ariaLabel,
}: {
  hold: ReturnType<typeof useHold>;
  label: string;
  ariaLabel: string;
}) {
  const p = hold.progress;
  const text = p === 0 ? label : p < 0.7 ? "Keep shaking…" : "Almost…";
  return (
    <button
      type="button"
      className="slab brass hold"
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        hold.begin();
      }}
      onPointerUp={hold.end}
      onPointerCancel={hold.end}
      onLostPointerCapture={hold.end}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          hold.begin();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") hold.end();
      }}
      onBlur={hold.end}
    >
      <span className="fill" aria-hidden="true" style={{ width: `${Math.round(p * 100)}%` }} />
      <span className="label">
        <ShakeIcon />
        {text}
      </span>
    </button>
  );
}
