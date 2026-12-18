"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Dock, Plaque } from "@/components/ui";
import { LIMITS } from "@/lib/santa";
import { sealGuessAction } from "../actions";

/** Today's clue arrives face down, in kraft paper. */
export function FlipClue({ text, number }: { text: string; number: number }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      className={`flipcard${flipped ? " flipped" : ""}`}
      onClick={() => setFlipped(!flipped)}
      aria-label={flipped ? `Clue ${number}: ${text}` : "New clue. Tap to turn it over"}
    >
      <span className="rot">
        <span className="face kraft">
          <span style={{ fontSize: 18, fontWeight: 800, fontVariationSettings: "'wdth' 88" }}>New clue.</span>
          <span style={{ fontSize: 15 }}>Tap to turn it over.</span>
        </span>
        <span className="face back">{text}</span>
      </span>
    </button>
  );
}

/** One sealed guess per person. The section and the dock share state, so they live together. */
export function GuessSection({ token, sealed, closed }: { token: string; sealed: string; closed: boolean }) {
  const [guess, setGuess] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const back = `/p/${token}`;

  function seal() {
    startTransition(async () => {
      const result = await sealGuessAction(token, guess);
      setError(result && !result.ok ? result.error : null);
    });
  }

  let dock;
  if (sealed || closed) {
    dock = (
      <Link href={closed ? `${back}/tonight` : back} className="slab brass">
        {closed ? "Shake out the spot" : "Back to my globe"}
      </Link>
    );
  } else if (guess.trim()) {
    dock = (
      <button type="button" className="slab brass" onClick={seal} disabled={pending}>
        {pending ? "Sealing…" : "Seal my guess"}
      </button>
    );
  } else {
    dock = (
      <button type="button" className="slab" aria-disabled="true">
        Write a guess to seal it
      </button>
    );
  }

  return (
    <div className="sec">
      <h2 className="h2">{sealed ? "Your sealed guess" : "Seal your guess"}</h2>
      {sealed ? (
        <>
          <Plaque className="shine" style={{ margin: 0, gap: 2 }}>
            <p className="eng engrave" style={{ fontSize: 26, letterSpacing: "0.08em", animationDelay: ".1s" }}>
              Sealed
            </p>
            <p style={{ fontSize: 14, fontWeight: 600, color: "var(--engraved)" }}>
              {closed ? "Opened with the spot." : "No take-backs. Opens with the spot."}
            </p>
          </Plaque>
          <p className="mut">You said: “{sealed}”</p>
        </>
      ) : closed ? (
        <p className="mut">Guessing’s closed. The spot is out, and so are everyone’s guesses.</p>
      ) : (
        <>
          <p className="mut">
            Worked it out? Write it down. Guesses stay sealed until the spot drops, then everyone sees who called it.
          </p>
          <input
            className="field"
            aria-label="Your guess"
            value={guess}
            maxLength={LIMITS.guess}
            placeholder="Somewhere with…"
            onChange={(e) => setGuess(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && guess.trim()) seal();
            }}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
      <Dock>{dock}</Dock>
    </div>
  );
}
