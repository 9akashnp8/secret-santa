"use client";

import { useActionState, useState } from "react";
import { LIMITS } from "@/lib/santa";
import { claimAction, saveWishlistAction, unlockAction, type FormResult } from "./actions";

function PinField({ id, name, label, autoFocus }: { id: string; name: string; label: string; autoFocus?: boolean }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        className="pin-input"
        type="password"
        inputMode="numeric"
        pattern="\d{4}"
        minLength={4}
        maxLength={4}
        autoComplete="off"
        required
        autoFocus={autoFocus}
        title="4 digits"
      />
    </>
  );
}

function Feedback({ result }: { result: FormResult }) {
  if (!result || result.ok) return null;
  return (
    <p className="error" role="alert">
      {result.error}
    </p>
  );
}

export function ClaimForm({ token }: { token: string }) {
  const [result, action, pending] = useActionState(claimAction.bind(null, token), null);
  return (
    <form action={action}>
      <PinField id="pin" name="pin" label="Choose a 4-digit PIN" autoFocus />
      <PinField id="confirm" name="confirm" label="Type it again" />
      <div className="actions">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Set PIN"}
        </button>
      </div>
      <Feedback result={result} />
    </form>
  );
}

export function UnlockForm({ token }: { token: string }) {
  const [result, action, pending] = useActionState(unlockAction.bind(null, token), null);
  return (
    <form action={action}>
      <PinField id="pin" name="pin" label="Your PIN" autoFocus />
      <div className="actions">
        <button type="submit" disabled={pending}>
          {pending ? "Checking…" : "Open"}
        </button>
      </div>
      <Feedback result={result} />
    </form>
  );
}

export function WishlistForm({ token, initial }: { token: string; initial: string }) {
  const [result, action, pending] = useActionState(saveWishlistAction.bind(null, token), null);
  const [text, setText] = useState(initial);
  const [savedText, setSavedText] = useState(initial);
  const dirty = text.trim() !== savedText.trim();

  return (
    <form
      action={(form) => {
        setSavedText(text);
        return action(form);
      }}
    >
      <label htmlFor="wishlist">Your wishlist</label>
      <textarea
        id="wishlist"
        name="wishlist"
        value={text}
        maxLength={LIMITS.wishlist}
        placeholder="Ideas, sizes, favourite things, things to avoid…"
        onChange={(e) => setText(e.target.value)}
      />
      <div className="actions" style={{ alignItems: "center" }}>
        <button type="submit" className="secondary" disabled={pending || !dirty}>
          {pending ? "Saving…" : "Save wishlist"}
        </button>
        {result?.ok && !dirty && !pending && <span className="success">Saved</span>}
      </div>
      <Feedback result={result} />
    </form>
  );
}

export function RevealCard({ recipient, wishlist }: { recipient: string; wishlist: string }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button type="button" className="gift" onClick={() => setOpen(true)}>
        <span>Tap to see who you&rsquo;re buying for</span>
      </button>
    );
  }

  return (
    <div className="revealed">
      <p className="muted" style={{ margin: 0 }}>
        You&rsquo;re buying a gift for
      </p>
      <p className="recipient">{recipient}</p>
      {wishlist ? (
        <>
          <p className="small muted" style={{ marginBottom: 0 }}>
            Their wishlist
          </p>
          <p className="wishlist">{wishlist}</p>
        </>
      ) : (
        <p className="small muted">
          No wishlist yet. Check back later, they might add one.
        </p>
      )}
      <button type="button" className="ghost" onClick={() => setOpen(false)}>
        Hide
      </button>
    </div>
  );
}
