"use client";

import { useRouter } from "next/navigation";
import { addTransitionType, startTransition, useEffect, useState } from "react";
import { FitGlobe, GLOBE_MOVES } from "@/components/Globe";
import { HoldSlab, useHold } from "@/components/HoldSlab";
import { ClueHolder, Dock, GiftIcon, LockIcon, Plaque, Stage } from "@/components/ui";
import type { PartyView } from "@/lib/santa";
import { playSound } from "@/lib/sound";
import { markSeenAction } from "./actions";
import { TheirWishlist } from "./TheirWishlist";

/** The snow settles in the big globe for this long before the name comes up. */
const SETTLE_MS = 900;

/**
 * First visit after the PIN: hold to shake the big globe. Once the snow
 * settles, the globe draws back up to its smaller size and the name comes up
 * in the plaque, with the wishlist nudge sitting on the dock's button.
 */
export function RevealScreen({
  token,
  name,
  recipient,
  theirWishlist,
  party,
}: {
  token: string;
  name: string;
  recipient: string;
  theirWishlist: string;
  party: PartyView;
}) {
  const router = useRouter();
  const hold = useHold(() => {
    void markSeenAction(token);
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!hold.done) return;
    const timer = setTimeout(() => {
      // Starts as the engraving comes in.
      playSound("chime", 0.5);
      startTransition(() => {
        addTransitionType(GLOBE_MOVES);
        setOpen(true);
      });
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [hold.done]);

  return (
    <Stage
      header={
        open ? (
          <h1 className="disp h1">There they are.</h1>
        ) : (
          <>
            <h1 className="disp h1">Shake it, {name}. Your person’s inside.</h1>
            <p className="sub lockline">
              <LockIcon />
              Locked to your PIN. Only you can open this.
            </p>
          </>
        )
      }
      globe={<FitGlobe id="reveal" seed={7} interactive snow={hold.snow} wobble={hold.shaking} size={open ? "crest" : "stage"} />}
      docked
      sound
      className={open ? "note-dock" : ""}
    >
      <Plaque className={`tall${open ? " shine" : ""}`} style={{ gap: 4 }}>
        {open ? (
          <>
            <p className="eng engrave" style={{ fontFamily: "var(--ui)", fontSize: 14, fontWeight: 600, animationDelay: ".5s" }}>
              You’re the Secret Santa for
            </p>
            <p className="eng engrave" style={{ fontSize: 44, lineHeight: 1, letterSpacing: "0.04em", overflowWrap: "anywhere", animationDelay: ".7s" }}>
              {recipient}
            </p>
          </>
        ) : (
          <p className="eng" style={{ fontSize: 26, letterSpacing: "0.14em" }}>
            No peeking
          </p>
        )}
      </Plaque>

      {!open ? (
        <p className="mut center shake-help">
          Check nobody’s behind you. The big shake happens once; after that it’s one tap.
        </p>
      ) : (
        <div className="lift" style={{ margin: "16px 12px 0", display: "flex", flexDirection: "column", animationDelay: "1.5s" }}>
          <TheirWishlist name={recipient} text={theirWishlist} />
          <ClueHolder party={party} token={token} style={{ marginTop: 24 }} />
        </div>
      )}

      {open ? (
        <Dock
          note={
            <>
              <GiftIcon size={20} />
              <span>
                Your own Santa is waiting on <strong>your</strong> list. Give them something to go on.
              </span>
            </>
          }
        >
          <button
            type="button"
            className="slab brass"
            onClick={() => {
              router.refresh();
              window.scrollTo({ top: 0 });
            }}
          >
            Write my wishlist
          </button>
        </Dock>
      ) : (
        <Dock>
          <HoldSlab hold={hold} label="Hold to shake" ariaLabel="Press and hold to shake the globe" />
        </Dock>
      )}
    </Stage>
  );
}
