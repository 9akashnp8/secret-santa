"use client";

import { useRouter } from "next/navigation";
import { addTransitionType, useEffect, useRef, useState, useTransition } from "react";
import { FitGlobe, GLOBE_MOVES } from "@/components/Globe";
import { Backspace, Dock, Plaque, Stage, Star } from "@/components/ui";
import { playSound } from "@/lib/sound";
import { checkPinAction, claimAction, enterAction } from "./actions";

/** How long "Locked in" shows before the globe opens. */
const OPEN_AFTER_MS = 1400;

const WRONG_LINES = [
  "Not it. The elves are taking notes.",
  "Still not it. The elves have a clipboard now.",
  "Nope. If you’re stuck, the organizer can reset it.",
];

/** First visit (claim: pick a PIN twice) or a new phone (unlock: enter it once). */
export function PinScreen({ token, name, mode }: { token: string; name: string; mode: "claim" | "unlock" }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [first, setFirst] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [wrong, setWrong] = useState(0);
  const [shake, setShake] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirming = mode === "claim" && first !== null;
  const ready = pin.length === 4 && !pending;

  function fail(message: string) {
    setProblem(message);
    setPin("");
    setShake((n) => n + 1);
    playSound("wrong");
  }

  function press(digit: string) {
    if (done || pending) return;
    setProblem(null);
    if (pin.length < 4) playSound("stamp");
    setPin((p) => (p.length < 4 ? p + digit : p));
  }

  function submit() {
    if (pin.length !== 4 || pending || done) return;
    if (mode === "claim" && first === null) {
      setFirst(pin);
      setPin("");
      return;
    }
    startTransition(async () => {
      const result = mode === "claim" ? await claimAction(token, first ?? "", pin) : await checkPinAction(token, pin);
      if (result?.ok) {
        setDone(pin);
        playSound("locked");
        return;
      }
      const error = result && !result.ok ? result.error : "Something went wrong. Try again.";
      if (mode === "claim") setFirst(null);
      if (error === "wrong-pin") {
        setWrong((w) => w + 1);
        fail(WRONG_LINES[Math.min(wrong, WRONG_LINES.length - 1)]);
      } else {
        fail(error);
      }
    });
  }

  // Once the PIN is in, the globe opens by itself: a beat to read "Locked in",
  // then this phone is remembered and the page re-renders as the next screen.
  const entering = useRef(false);
  useEffect(() => {
    if (!done || entering.current) return;
    const timer = setTimeout(() => {
      entering.current = true;
      startTransition(async () => {
        addTransitionType(GLOBE_MOVES);
        const result = await enterAction(token, done);
        if (!result?.ok) router.refresh();
      });
    }, OPEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [done, token, router]);

  // A hardware keyboard works too.
  const keys = useRef({ press, submit, back: () => setPin((p) => p.slice(0, -1)) });
  useEffect(() => {
    keys.current = { press, submit, back: () => setPin((p) => p.slice(0, -1)) };
  });
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^\d$/.test(e.key)) keys.current.press(e.key);
      else if (e.key === "Backspace") keys.current.back();
      else if (e.key === "Enter") keys.current.submit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const help =
    problem ??
    (mode === "claim"
      ? confirming
        ? "Once more, so the elves are sure."
        : "It keeps this link yours, even from the organizer. Especially the organizer."
      : "Forgot it, or never set one? The organizer can reset it.");

  const headline = mode === "claim" ? `${name}, you’re on the list. Now lock it.` : `New phone, ${name}? Prove it’s you.`;
  const prompt = mode === "claim" ? (confirming ? "Stamp it again" : "Stamp a 4-digit PIN") : "Enter your PIN";
  const submitLabel = pending
    ? "Checking…"
    : mode === "unlock"
      ? "Unlock"
      : confirming
        ? "Confirm PIN"
        : "Lock it in";
  const waitingLabel = mode === "unlock" ? "Enter your PIN" : confirming ? "Type it again" : "Pick 4 digits";

  return (
    <Stage
      header={<h1 className="disp h1">{headline}</h1>}
      globe={<FitGlobe id="pin" seed={mode === "claim" ? 3 : 31} size="crest" />}
      docked
      sound
      className="compact"
    >
      {!done ? (
        <>
          <Plaque style={{ gap: 7 }}>
            <p className="eng" style={{ fontSize: 14, letterSpacing: "0.08em" }}>
              {prompt}
            </p>
            <div key={shake} className={`slots${shake ? " nudge" : ""}`} aria-live="polite" aria-label={`${pin.length} of 4 digits entered`}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`slot-digit${i < pin.length ? " on" : ""}`}>
                  <Star />
                </span>
              ))}
            </div>
          </Plaque>
          <p className={`help${problem ? " bad" : ""}`} role={problem ? "alert" : undefined}>
            {help}
          </p>
          <div className="keypad">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button key={d} type="button" className="key lacq" onClick={() => press(d)}>
                {d}
              </button>
            ))}
            <span />
            <button type="button" className="key lacq" onClick={() => press("0")}>
              0
            </button>
            <button type="button" className="key plain" aria-label="Delete last digit" onClick={() => setPin((p) => p.slice(0, -1))}>
              <Backspace />
            </button>
          </div>
        </>
      ) : (
        <>
          <Plaque className="shine">
            <p className="eng engrave" style={{ fontSize: mode === "claim" ? 32 : 28, letterSpacing: "0.04em", whiteSpace: "nowrap", animationDelay: ".1s" }}>
              {mode === "claim" ? "Locked in" : "Welcome back"}
            </p>
          </Plaque>
          <p className="lift center" style={{ margin: "24px 12px 0", fontSize: 17, lineHeight: 1.45, animationDelay: ".5s" }}>
            {mode === "claim"
              ? "Only your PIN opens this now, on any phone. Anyone else gets coal."
              : "This phone remembers you now. Your person is still your person."}
          </p>
        </>
      )}

      <Dock>
        {done ? (
          <div className="slab wait" role="status">
            Opening your globe…
          </div>
        ) : ready ? (
          <button type="button" className="slab brass" onClick={submit}>
            {submitLabel}
          </button>
        ) : (
          <button type="button" className="slab" aria-disabled="true">
            {pending ? "Checking…" : waitingLabel}
          </button>
        )}
      </Dock>
    </Stage>
  );
}
