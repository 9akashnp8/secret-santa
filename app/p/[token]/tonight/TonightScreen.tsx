"use client";

import Link from "next/link";
import { addTransitionType, startTransition, useEffect, useState, useSyncExternalStore } from "react";
import { FitGlobe, GLOBE_MOVES } from "@/components/Globe";
import { HoldSlab, useHold } from "@/components/HoldSlab";
import { BackArrow, CheckIcon, Dock, PinIcon, Plaque, Stage } from "@/components/ui";
import type { PartyView } from "@/lib/santa";
import { playSound } from "@/lib/sound";

type Spot = NonNullable<PartyView["spot"]>;

const noopSubscribe = () => () => {};

/** On the day: one last shake of the big globe shows the spot, then the checklist and everyone's guesses. */
export function TonightScreen({
  token,
  when,
  recipient,
  spot,
  guesses,
}: {
  token: string;
  when: string;
  recipient: string;
  spot: Spot;
  guesses: { name: string; guess: string }[];
}) {
  const hold = useHold(() => {});
  // As on the first reveal: the snow settles in the big globe, then the globe
  // draws back up and the spot comes up in the plaque.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!hold.done) return;
    const timer = setTimeout(() => {
      // Starts as the engraving comes in.
      playSound("chime", 0.6);
      startTransition(() => {
        addTransitionType(GLOBE_MOVES);
        setOpen(true);
      });
    }, 900);
    return () => clearTimeout(timer);
  }, [hold.done]);
  const items = [`${recipient}’s gift, wrapped`, ...spot.bring];
  const storageKey = `ss-checklist-${token}`;
  // The checklist lives on this phone only.
  const stored = useSyncExternalStore(
    noopSubscribe,
    () => window.localStorage.getItem(storageKey) ?? "[]",
    () => "[]",
  );
  const [ticked, setTicked] = useState<string[] | null>(null);
  const done = ticked ?? (JSON.parse(stored) as string[]);

  function toggle(item: string) {
    const next = done.includes(item) ? done.filter((x) => x !== item) : [...done, item];
    setTicked(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Private mode: the ticks just won't stick.
    }
  }

  return (
    <Stage
      header={
        <>
          <h1 className="disp huge">Tonight.</h1>
          <p className="sub">{when ? `${when}. ` : ""}Bring your best poker face.</p>
        </>
      }
      globe={<FitGlobe id="tonight" seed={19} interactive calmCount={22} snow={hold.snow} wobble={hold.shaking} size={open ? "crest" : "stage"} />}
      docked
      sound
    >
      <Plaque className={open ? "shine" : ""}>
        {open ? (
          <p className="eng engrave" style={{ fontSize: 30, letterSpacing: "0.03em", overflowWrap: "anywhere", animationDelay: ".6s" }}>
            {spot.place}
          </p>
        ) : (
          <p className="eng" style={{ fontSize: 24, letterSpacing: "0.12em" }}>
            Still a secret
          </p>
        )}
      </Plaque>

      <div style={{ margin: "16px 12px 0" }}>
        {open ? (
          <p className="mut center lift" style={{ animationDelay: "1.4s" }}>
            Every clue adds up now. See you there.
          </p>
        ) : (
          <p className="mut center">One last shake. The spot’s been in there all along.</p>
        )}

        {(spot.meetAt || spot.lookFor) && (
          <div className="grid2" style={{ marginTop: 28 }}>
            {spot.meetAt && (
              <div>
                <p className="fact-label">Meet at</p>
                <p className="fact">{spot.meetAt}</p>
              </div>
            )}
            {spot.lookFor && (
              <div>
                <p className="fact-label">Look for</p>
                <p className="fact">{spot.lookFor}</p>
              </div>
            )}
          </div>
        )}

        <h2 className="h2" style={{ marginTop: 32, fontSize: 17, color: "var(--brass-hi)" }}>
          Before you leave
        </h2>
        <div style={{ marginTop: 6 }}>
          {items.map((item) => (
            <button key={item} type="button" className="check" aria-pressed={done.includes(item)} onClick={() => toggle(item)}>
              <span className="box">{done.includes(item) && <CheckIcon />}</span>
              <span className="what">{item}</span>
            </button>
          ))}
        </div>

        {open && (
          <div className="sec">
            <h2 className="h2">Who called it</h2>
            {guesses.length ? (
              <ul className="stack" style={{ gap: 8 }}>
                {guesses.map((g) => (
                  <li key={g.name} className="panel">
                    <p style={{ fontWeight: 700 }}>{g.name}</p>
                    <p className="mut">“{g.guess}”</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mut">Nobody sealed a guess. Very trusting bunch.</p>
            )}
          </div>
        )}

        <Link href={`/p/${token}`} className="textbtn" style={{ marginTop: 24 }}>
          <BackArrow />
          Back to my globe
        </Link>
      </div>

      <Dock>
        {open ? (
          spot.mapUrl ? (
            <a href={spot.mapUrl} target="_blank" rel="noopener noreferrer" className="slab brass">
              <PinIcon />
              Directions
            </a>
          ) : (
            <Link href={`/p/${token}`} className="slab brass">
              Back to my globe
            </Link>
          )
        ) : (
          <HoldSlab hold={hold} label="Hold to shake" ariaLabel="Press and hold to shake out the spot" />
        )}
      </Dock>
    </Stage>
  );
}
