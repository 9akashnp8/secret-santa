"use client";

import { useState, useTransition } from "react";
import { Globe, GLOBE } from "@/components/Globe";
import { ClueHolder, Dock, PlusIcon, Stage } from "@/components/ui";
import { LIMITS, type PartyView } from "@/lib/santa";
import { saveWishlistAction } from "./actions";
import { TheirWishlist } from "./TheirWishlist";

const PROMPTS = [
  ["Sizes", "Sizes: "],
  ["I love", "I love: "],
  ["Please no", "Please no: "],
] as const;

/** Later visits: the name is frosted over until tapped; the main job is the wishlist. */
export function ReturnScreen({
  token,
  name,
  recipient,
  theirWishlist,
  myWishlist,
  sleeps,
  budget,
  party,
}: {
  token: string;
  name: string;
  recipient: string;
  theirWishlist: string;
  myWishlist: string;
  sleeps: string | null;
  budget: string;
  party: PartyView;
}) {
  const [shown, setShown] = useState(false);
  const [text, setText] = useState(myWishlist);
  const [saved, setSaved] = useState(myWishlist);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = text.trim() !== saved.trim();
  const prompts = budget ? [...PROMPTS, [`Under ${budget}`, `Something under ${budget}: `] as const] : PROMPTS;

  function add(prefix: string) {
    setText((t) => (t && !t.endsWith("\n") ? `${t}\n` : t) + prefix);
    setJustSaved(false);
  }

  function save() {
    const value = text;
    startTransition(async () => {
      const result = await saveWishlistAction(token, value);
      if (result?.ok) {
        setSaved(value);
        setError(null);
        setJustSaved(true);
      } else if (result) {
        setError(result.error);
      }
    });
  }

  return (
    <Stage globe={<Globe id="return" seed={11} calmCount={22} {...GLOBE.slice} />} docked>
      <div style={{ margin: "4px 12px 0" }}>
        <div className="row" style={{ alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
          <h1 className="disp" style={{ fontSize: 30 }}>
            Hi again, {name}
          </h1>
          {sleeps && <p style={{ fontSize: 15, fontWeight: 700, color: "var(--brass-hi)", whiteSpace: "nowrap" }}>{sleeps}</p>}
        </div>
      </div>

      <button
        type="button"
        className="plaque brass frost-plaque"
        aria-pressed={shown}
        aria-label={shown ? `Your person: ${recipient}. Tap to frost it again` : "Tap to show your person"}
        onClick={() => setShown(!shown)}
        style={{ marginTop: 16 }}
      >
        <span className="screw l" />
        <span className="screw r" />
        <span className="eng name" style={{ filter: shown ? "none" : "blur(9px)" }} aria-hidden={!shown}>
          {shown ? recipient : "Psst"}
        </span>
        <span className="frost" style={{ opacity: shown ? 0 : 1 }} aria-hidden="true">
          Tap to wipe the frost
        </span>
      </button>

      <div style={{ margin: "0 12px" }}>
        {shown && (
          <div className="lift" style={{ marginTop: 16 }}>
            <TheirWishlist name={recipient} text={theirWishlist} />
          </div>
        )}

        <div className="sec">
          <h2 className="h2">Your wishlist</h2>
          {!text.trim() && (
            <>
              <p className="mut">
                <strong style={{ color: "var(--warn)" }}>Still empty.</strong> Your Santa is refreshing this page, sweating.
              </p>
              <div className="chips">
                {prompts.map(([label, prefix]) => (
                  <button key={label} type="button" className="chip" onClick={() => add(prefix)}>
                    <PlusIcon />
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          <textarea
            className="field"
            aria-label="Your wishlist"
            value={text}
            maxLength={LIMITS.wishlist}
            placeholder="Sizes, things you love, things you’d rather not get…"
            onChange={(e) => {
              setText(e.target.value);
              setJustSaved(false);
            }}
            style={{ minHeight: 110 }}
          />
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : (
            <p className="mut small">Whoever drew you sees this. Change it any time.</p>
          )}
        </div>

        <ClueHolder party={party} token={token} style={{ marginTop: 40 }} />
      </div>

      <Dock>
        {dirty || pending ? (
          <button type="button" className="slab brass" onClick={save} disabled={pending}>
            {pending ? "Saving…" : "Save wishlist"}
          </button>
        ) : (
          <button type="button" className="slab" aria-disabled="true">
            {justSaved ? "Saved. Your Santa can see it" : text.trim() ? "Wishlist saved" : "Write something to save"}
          </button>
        )}
      </Dock>
    </Stage>
  );
}
