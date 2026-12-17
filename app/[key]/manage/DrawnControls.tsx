"use client";

import { useActionState, useState, useSyncExternalStore, useTransition } from "react";
import type { EventDetails } from "@/lib/santa";
import { cancelDrawAction, resetClaimAction, updateDetailsAction, type ActionResult } from "./actions";

const noopSubscribe = () => () => {};

/** One person's row: their link, copy and share, and a PIN reset that asks first. */
export function PersonRow({
  adminKey,
  participantId,
  name,
  url,
  eventName,
  claimed,
  resets,
}: {
  adminKey: string;
  participantId: string;
  name: string;
  url: string;
  eventName: string;
  claimed: boolean;
  resets: number;
}) {
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // False on the server, real value in the browser, without a hydration mismatch.
  const canShare = useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copy this link:", url);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function share() {
    try {
      await navigator.share({
        title: eventName,
        text: `${name}, here's your Secret Santa link for ${eventName}. It's just for you, so don't share it!`,
        url,
      });
    } catch {
      // The person closed the share sheet.
    }
  }

  function reset() {
    startTransition(async () => {
      const result = await resetClaimAction(adminKey, participantId);
      setError(result.ok ? null : result.error);
      setAsking(false);
    });
  }

  return (
    <li className="person">
      <div className="person-head">
        <span style={{ fontSize: 17, fontWeight: 700 }}>{name}</span>
        <span className="row" style={{ gap: 6 }}>
          {resets > 0 && <span className="badge reset">PIN reset {resets}×</span>}
          <span className={`badge ${claimed ? "opened" : "waiting"}`}>{claimed ? "Opened" : "Not opened yet"}</span>
        </span>
      </div>
      <p className="link-text">{url}</p>
      {asking ? (
        <div className="panel lift stack" style={{ marginTop: 8, gap: 10 }}>
          <p style={{ fontSize: 15, lineHeight: 1.4 }}>
            Reset {name}’s PIN? Only if they asked. Their link stays the same, and the reset is counted here for
            everyone to see.
          </p>
          <div className="row">
            <button type="button" className="slab brass" onClick={reset} disabled={pending} style={{ minHeight: 40, fontSize: 15 }}>
              {pending ? "Resetting…" : "Yes, reset it"}
            </button>
            <button type="button" className="ghostbtn" onClick={() => setAsking(false)} style={{ minHeight: 40 }}>
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <div className="person-actions">
          <button type="button" className="ghostbtn sm" onClick={copy}>
            {copied ? "Copied" : "Copy link"}
          </button>
          {canShare && (
            <button type="button" className="ghostbtn sm" onClick={share}>
              Share
            </button>
          )}
          {claimed && (
            <button type="button" className="textbtn" onClick={() => setAsking(true)} style={{ minHeight: 38, marginLeft: "auto" }}>
              Reset PIN
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert" style={{ marginTop: 8 }}>
          {error}
        </p>
      )}
    </li>
  );
}

export function RedrawButton({ adminKey }: { adminKey: string }) {
  const [pending, startTransition] = useTransition();

  function redraw() {
    const ok = window.confirm(
      "Cancel the draw?\n\nEvery link and PIN stops working. You can then change who's taking part and run a new draw. Everyone will need their new link.",
    );
    if (!ok) return;
    startTransition(async () => {
      await cancelDrawAction(adminKey);
    });
  }

  return (
    <button type="button" className="ghostbtn danger" onClick={redraw} disabled={pending} style={{ alignSelf: "flex-start" }}>
      {pending ? "Cancelling…" : "Cancel draw and start over"}
    </button>
  );
}

export function DetailsEditor({ adminKey, details }: { adminKey: string; details: EventDetails }) {
  const [open, setOpen] = useState(false);
  const [result, action, pending] = useActionState<ActionResult | null, FormData>(updateDetailsAction.bind(null, adminKey), null);

  return (
    <div className="sec">
      <button type="button" className="disclosure" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="h2">Edit name, budget or date</span>
        <span style={{ color: "var(--brass-hi)", fontSize: 15, fontWeight: 600 }}>{open ? "Close" : "Open"}</span>
      </button>
      {open && (
        <form action={action} className="lift stack" style={{ gap: 10 }}>
          <div>
            <label className="lbl" htmlFor="d-name">
              Event name
            </label>
            <input id="d-name" name="name" className="field" defaultValue={details.name} maxLength={80} required />
          </div>
          <div className="grid2">
            <div>
              <label className="lbl" htmlFor="d-budget">
                Budget
              </label>
              <input id="d-budget" name="budget" className="field" defaultValue={details.budget} maxLength={40} />
            </div>
            <div>
              <label className="lbl" htmlFor="d-date">
                Exchange date
              </label>
              <input id="d-date" name="date" type="date" className="field" defaultValue={details.date} />
            </div>
          </div>
          <button type="submit" className="ghostbtn" disabled={pending} style={{ alignSelf: "flex-start" }}>
            {pending ? "Saving…" : "Save details"}
          </button>
          {result && !result.ok && (
            <p className="error" role="alert">
              {result.error}
            </p>
          )}
          {result?.ok && <p className="ok">Saved.</p>}
        </form>
      )}
    </div>
  );
}
