"use client";

import { useRouter } from "next/navigation";
import { FitGlobe, GLOBE } from "@/components/Globe";
import { HoldSlab, useHold } from "@/components/HoldSlab";
import { ClueHolder, Dock, GiftIcon, Plaque, Stage } from "@/components/ui";
import type { PartyView } from "@/lib/santa";
import { markSeenAction } from "./actions";
import { TheirWishlist } from "./TheirWishlist";

/** First visit after the PIN: hold to shake the globe, and the name settles out of the snow. */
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
  const open = hold.done;

  return (
    <Stage
      header={<h1 className="disp h1">{open ? "There they are." : `Shake it, ${name}. Your person’s inside.`}</h1>}
      globe={<FitGlobe id="reveal" seed={7} interactive snow={hold.snow} wobble={hold.shaking} tall={GLOBE.hero} short={GLOBE.mid} />}
      docked
    >
      <Plaque className={`tall${open ? " shine" : ""}`} style={{ gap: 4, marginTop: 2 }}>
        {open ? (
          <>
            <p className="eng engrave" style={{ fontFamily: "var(--ui)", fontSize: 14, fontWeight: 600, animationDelay: ".9s" }}>
              You’re the Secret Santa for
            </p>
            <p className="eng engrave" style={{ fontSize: 44, lineHeight: 1, letterSpacing: "0.04em", overflowWrap: "anywhere" }}>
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
        <p className="mut center" style={{ margin: "22px 20px 0" }}>
          Check nobody’s behind you. The big shake happens once; after that it’s one tap.
        </p>
      ) : (
        <div className="lift" style={{ margin: "16px 12px 0", display: "flex", flexDirection: "column", animationDelay: "2.2s" }}>
          <TheirWishlist name={recipient} text={theirWishlist} />
          <div className="row" style={{ marginTop: 24, gap: 12 }}>
            <GiftIcon />
            <p className="mut">
              Your own Santa is waiting on <strong style={{ color: "var(--cream)" }}>your</strong> list. Give them something to go on.
            </p>
          </div>
          <ClueHolder party={party} token={token} style={{ marginTop: 36 }} />
          <button type="button" className="textbtn" onClick={hold.reset} style={{ marginTop: 12, alignSelf: "center" }}>
            Shake it again
          </button>
        </div>
      )}

      <Dock>
        {open ? (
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
        ) : (
          <HoldSlab hold={hold} label="Hold to shake" ariaLabel="Press and hold to shake the globe" />
        )}
      </Dock>
    </Stage>
  );
}
