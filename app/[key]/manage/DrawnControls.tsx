"use client";

import { useActionState, useState, useSyncExternalStore, useTransition } from "react";
import type { EventDetails } from "@/lib/santa";
import {
  cancelDrawAction,
  resetClaimAction,
  updateDetailsAction,
  type ActionResult,
} from "./actions";

const noopSubscribe = () => () => {};

export function LinkButtons({ url, name, eventName }: { url: string; name: string; eventName: string }) {
  const [copied, setCopied] = useState(false);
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

  return (
    <>
      <button type="button" className="secondary" onClick={copy}>
        {copied ? "Copied!" : "Copy link"}
      </button>
      {canShare && (
        <button type="button" className="secondary" onClick={share}>
          Share
        </button>
      )}
    </>
  );
}

export function ResetButton({ adminKey, participantId, name }: { adminKey: string; participantId: string; name: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function reset() {
    const ok = window.confirm(
      `Reset ${name}'s PIN?\n\nOnly do this if ${name} asked you to. Their link stays the same and they'll set a new PIN when they open it. The reset will be counted on this page.`,
    );
    if (!ok) return;
    startTransition(async () => {
      const result = await resetClaimAction(adminKey, participantId);
      setError(result.ok ? null : result.error);
    });
  }

  return (
    <>
      <button type="button" className="ghost" onClick={reset} disabled={pending}>
        {pending ? "Resetting…" : "Reset PIN"}
      </button>
      {error && <p className="error">{error}</p>}
    </>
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
    <button type="button" className="secondary" onClick={redraw} disabled={pending}>
      {pending ? "Cancelling…" : "Cancel draw and start over"}
    </button>
  );
}

export function DetailsForm({ adminKey, details }: { adminKey: string; details: EventDetails }) {
  const [result, action, pending] = useActionState<ActionResult | null, FormData>(
    updateDetailsAction.bind(null, adminKey),
    null,
  );

  return (
    <form action={action}>
      <label htmlFor="event-name">Event name</label>
      <input id="event-name" name="name" defaultValue={details.name} maxLength={80} required />
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <label htmlFor="budget">Budget</label>
          <input id="budget" name="budget" defaultValue={details.budget} maxLength={40} />
        </div>
        <div style={{ flex: 1 }}>
          <label htmlFor="date">Exchange date</label>
          <input id="date" name="date" type="date" defaultValue={details.date} />
        </div>
      </div>
      <div className="actions">
        <button type="submit" className="secondary" disabled={pending}>
          {pending ? "Saving…" : "Save details"}
        </button>
      </div>
      {result && !result.ok && <p className="error">{result.error}</p>}
      {result?.ok && <p className="success">Saved.</p>}
    </form>
  );
}
