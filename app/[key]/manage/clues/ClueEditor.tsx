"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Globe, GLOBE } from "@/components/Globe";
import { BackArrow, Dock, LockIcon, PlusIcon, Stage, XIcon } from "@/components/ui";
import { formatShortDate } from "@/lib/format";
import { LIMITS, type Clue, type PartyPlan } from "@/lib/santa";
import { savePlanAction, type ActionResult } from "../actions";

function newId() {
  return Math.random().toString(36).slice(2, 10);
}

export function ClueEditor({
  adminKey,
  initial,
  today,
  defaultRevealDate,
  guesses,
  drawn,
}: {
  adminKey: string;
  initial: PartyPlan;
  today: string;
  defaultRevealDate: string;
  guesses: { sealed: number; of: number };
  drawn: boolean;
}) {
  const [plan, setPlan] = useState<PartyPlan>({
    ...initial,
    revealDate: initial.revealDate || defaultRevealDate,
  });
  const [draftItem, setDraftItem] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();

  function patch(next: Partial<PartyPlan>) {
    setPlan((p) => ({ ...p, ...next }));
    setDirty(true);
    setResult(null);
  }

  function patchClue(id: string, next: Partial<Clue>) {
    patch({ clues: plan.clues.map((c) => (c.id === id ? { ...c, ...next } : c)) });
  }

  function addItem() {
    const item = draftItem.trim();
    if (!item) return;
    if (!plan.bring.some((b) => b.toLocaleLowerCase() === item.toLocaleLowerCase())) {
      patch({ bring: [...plan.bring, item] });
    }
    setDraftItem("");
  }

  function save() {
    startTransition(async () => {
      const saved = await savePlanAction(adminKey, plan);
      setResult(saved);
      if (saved.ok) setDirty(false);
    });
  }

  return (
    <Stage globe={<Globe id="clue-editor" seed={47} calmCount={22} {...GLOBE.slice} />} docked>
      <div style={{ margin: "4px 12px 0" }}>
        <h1 className="disp" style={{ fontSize: 32 }}>
          Clues to the party
        </h1>
        <p className="mut" style={{ marginTop: 8 }}>
          Each clue turns up for everyone once its date arrives. Keep them vague. They’re smarter than they look.
        </p>

        <div className="sec">
          <h2 className="h2">The spot</h2>
          <div>
            <label className="lbl" htmlFor="c-place">
              Place
            </label>
            <input id="c-place" className="field" value={plan.place} maxLength={LIMITS.place} placeholder="Where you’re all meeting" onChange={(e) => patch({ place: e.target.value })} />
          </div>
          <div>
            <label className="lbl" htmlFor="c-map">
              Map link
            </label>
            <input id="c-map" className="field" type="url" inputMode="url" value={plan.mapUrl} maxLength={LIMITS.mapUrl} placeholder="https://maps.google.com/…" onChange={(e) => patch({ mapUrl: e.target.value })} />
          </div>
          <div className="grid2">
            <div>
              <label className="lbl" htmlFor="c-day">
                Reveal on
              </label>
              <input id="c-day" className="field" type="date" value={plan.revealDate} onChange={(e) => patch({ revealDate: e.target.value })} />
            </div>
            <div>
              <label className="lbl" htmlFor="c-time">
                At
              </label>
              <input id="c-time" className="field" type="time" value={plan.revealTime} onChange={(e) => patch({ revealTime: e.target.value })} />
            </div>
          </div>
          <div className="grid2">
            <div>
              <label className="lbl" htmlFor="c-meet">
                Meet at
              </label>
              <input id="c-meet" className="field" value={plan.meetAt} maxLength={LIMITS.meetAt} placeholder="4 pm" onChange={(e) => patch({ meetAt: e.target.value })} />
            </div>
            <div>
              <label className="lbl" htmlFor="c-look">
                Look for
              </label>
              <input id="c-look" className="field" value={plan.lookFor} maxLength={LIMITS.lookFor} placeholder="The red blanket" onChange={(e) => patch({ lookFor: e.target.value })} />
            </div>
          </div>
          <p className="mut row" style={{ alignItems: "flex-start" }}>
            <span style={{ flex: "none", marginTop: 3, color: "var(--brass-hi)" }}>
              <LockIcon />
            </span>
            Nobody sees the place until then. The globe stays shut.
          </p>
        </div>

        <div className="sec">
          <h2 className="h2">Clues ({plan.clues.length})</h2>
          {plan.clues.map((clue, i) => {
            const out = clue.date && clue.date <= today;
            const state = !clue.date ? "Pick a date" : out ? `Out since ${formatShortDate(clue.date)}` : `Opens ${formatShortDate(clue.date)}`;
            return (
              <div key={clue.id} className="panel stack" style={{ gap: 8 }}>
                <div className="row" style={{ gap: 10 }}>
                  <input
                    className="field"
                    type="date"
                    aria-label={`Clue ${i + 1} date`}
                    value={clue.date}
                    onChange={(e) => patchClue(clue.id, { date: e.target.value })}
                    style={{ flex: "none", width: 160, minHeight: 40, padding: "6px 10px" }}
                  />
                  <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: out ? "var(--sage)" : "var(--brass-hi)" }}>{state}</span>
                  <button
                    type="button"
                    className="x"
                    aria-label={`Remove clue ${i + 1}`}
                    onClick={() => patch({ clues: plan.clues.filter((c) => c.id !== clue.id) })}
                  >
                    <XIcon />
                  </button>
                </div>
                <textarea
                  className="field"
                  aria-label={`Clue ${i + 1} text`}
                  value={clue.text}
                  maxLength={LIMITS.clue}
                  placeholder="Something true, but not too true"
                  onChange={(e) => patchClue(clue.id, { text: e.target.value })}
                  style={{ minHeight: 72 }}
                />
              </div>
            );
          })}
          {plan.clues.length < LIMITS.clues && (
            <button
              type="button"
              className="ghostbtn"
              onClick={() => patch({ clues: [...plan.clues, { id: newId(), date: "", text: "" }] })}
              style={{ alignSelf: "flex-start" }}
            >
              <PlusIcon />
              Add a clue
            </button>
          )}
        </div>

        <div className="sec">
          <h2 className="h2">Bring along on the day</h2>
          <p className="mut">Shown as a checklist once the spot is out, after each person’s gift.</p>
          {plan.bring.length > 0 && (
            <ul className="chips">
              {plan.bring.map((item) => (
                <li key={item} className="chip removable">
                  {item}
                  <button type="button" className="x" aria-label={`Remove ${item}`} onClick={() => patch({ bring: plan.bring.filter((b) => b !== item) })}>
                    <XIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              addItem();
            }}
          >
            <input className="field" aria-label="Add something to bring" value={draftItem} maxLength={LIMITS.bringItem} placeholder="A torch" onChange={(e) => setDraftItem(e.target.value)} />
            <button type="submit" className="ghostbtn" disabled={!draftItem.trim()} style={{ flex: "none" }}>
              Add
            </button>
          </form>
        </div>

        {drawn && (
          <div className="sec">
            <h2 className="h2">Sealed guesses</h2>
            <p className="mut">
              <strong style={{ color: "var(--cream)" }}>
                {guesses.sealed} of {guesses.of}
              </strong>{" "}
              have sealed a guess. They open with the spot. Not even you can peek.
            </p>
          </div>
        )}

        <div className="sec" style={{ marginTop: 40 }}>
          {result && !result.ok && (
            <p className="error" role="alert">
              {result.error}
            </p>
          )}
          {result?.ok && result.message && <p className="ok">{result.message}</p>}
          <Link href={`/${adminKey}/manage`} className="textbtn" style={{ alignSelf: "flex-start" }}>
            <BackArrow />
            Back to the desk
          </Link>
        </div>
      </div>

      <Dock>
        {dirty || pending ? (
          <button type="button" className="slab brass" onClick={save} disabled={pending}>
            {pending ? "Saving…" : "Save clues"}
          </button>
        ) : (
          <button type="button" className="slab" aria-disabled="true">
            {result?.ok ? "Saved" : "No changes yet"}
          </button>
        )}
      </Dock>
    </Stage>
  );
}
