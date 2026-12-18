"use client";

import { useState, useTransition } from "react";
import { Globe, GLOBE } from "@/components/Globe";
import { Dock, Stage, XIcon } from "@/components/ui";
import type { EventRecord, Participant, SetupInput } from "@/lib/santa";
import { saveAndDrawAction, saveSetupAction, type ActionResult } from "./actions";

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function SetupForm({ adminKey, initial }: { adminKey: string; initial: EventRecord | null }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [budget, setBudget] = useState(initial?.budget ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [participants, setParticipants] = useState<Participant[]>(initial?.participants ?? []);
  const [exclusions, setExclusions] = useState<[string, string][]>(initial?.exclusions ?? []);
  const [newNames, setNewNames] = useState("");
  const [pairA, setPairA] = useState("");
  const [pairB, setPairB] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? "?";
  const input = (): SetupInput => ({ name, budget, date, participants, exclusions });
  const canDraw = participants.length >= 3 && name.trim() !== "";

  function addNames() {
    const existing = new Set(participants.map((p) => p.name.toLocaleLowerCase()));
    const added: Participant[] = [];
    for (const raw of newNames.split(/[,\n]/)) {
      const trimmed = raw.trim();
      if (!trimmed || existing.has(trimmed.toLocaleLowerCase())) continue;
      existing.add(trimmed.toLocaleLowerCase());
      added.push({ id: newId(), name: trimmed });
    }
    setParticipants([...participants, ...added]);
    setNewNames("");
  }

  function removePerson(id: string) {
    setParticipants(participants.filter((p) => p.id !== id));
    setExclusions(exclusions.filter(([a, b]) => a !== id && b !== id));
  }

  function addExclusion() {
    if (!pairA || !pairB || pairA === pairB) return;
    const exists = exclusions.some(([a, b]) => (a === pairA && b === pairB) || (a === pairB && b === pairA));
    if (!exists) setExclusions([...exclusions, [pairA, pairB]]);
    setPairA("");
    setPairB("");
  }

  function save() {
    startTransition(async () => setResult(await saveSetupAction(adminKey, input())));
  }

  function draw() {
    const ok = window.confirm(
      `Draw names for ${participants.length} people?\n\nAfter this, nobody can be added or removed without a full redraw.`,
    );
    if (!ok) return;
    startTransition(async () => setResult(await saveAndDrawAction(adminKey, input())));
  }

  return (
    <Stage globe={<Globe id="setup" seed={41} calmCount={22} {...GLOBE.slice} />} docked>
      <div style={{ margin: "4px 12px 0" }}>
        <h1 className="disp" style={{ fontSize: 32 }}>
          Set up the draw
        </h1>
        <p className="mut" style={{ marginTop: 8 }}>
          Bookmark this page. Only you can see it, and only with this exact address. Keep it to yourself.
        </p>

        <div className="sec">
          <h2 className="h2">The event</h2>
          <div>
            <label className="lbl" htmlFor="ev-name">
              Event name
            </label>
            <input
              id="ev-name"
              className="field"
              value={name}
              maxLength={80}
              placeholder="Friends Christmas 2026"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid2">
            <div>
              <label className="lbl" htmlFor="ev-budget">
                Budget
              </label>
              <input id="ev-budget" className="field" value={budget} maxLength={40} placeholder="₹500" onChange={(e) => setBudget(e.target.value)} />
            </div>
            <div>
              <label className="lbl" htmlFor="ev-date">
                Exchange date
              </label>
              <input id="ev-date" className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="sec">
          <h2 className="h2">Who’s taking part ({participants.length})</h2>
          <p className="mut">Include yourself. Paste several names with commas.</p>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              addNames();
            }}
          >
            <input className="field" aria-label="Names to add" value={newNames} placeholder="Asha, Ben, Chitra" onChange={(e) => setNewNames(e.target.value)} />
            <button type="submit" className="ghostbtn" disabled={!newNames.trim()} style={{ flex: "none" }}>
              Add
            </button>
          </form>
          {participants.length > 0 && (
            <ul className="chips">
              {participants.map((p) => (
                <li key={p.id} className="chip removable">
                  {p.name}
                  <button type="button" className="x" aria-label={`Remove ${p.name}`} onClick={() => removePerson(p.id)}>
                    <XIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="sec">
          <h2 className="h2">Who shouldn’t draw each other</h2>
          <p className="mut">Couples, housemates, anyone who’d swap gifts anyway. Works both ways. Optional.</p>
          {participants.length >= 2 ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8 }}>
              <select className="field" aria-label="First person" value={pairA} onChange={(e) => setPairA(e.target.value)}>
                <option value="">Person…</option>
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select className="field" aria-label="Second person" value={pairB} onChange={(e) => setPairB(e.target.value)}>
                <option value="">Person…</option>
                {participants
                  .filter((p) => p.id !== pairA)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
              <button type="button" className="ghostbtn" disabled={!pairA || !pairB || pairA === pairB} onClick={addExclusion}>
                Add
              </button>
            </div>
          ) : (
            <p className="mut small">Add people first.</p>
          )}
          {exclusions.length > 0 && (
            <ul className="stack" style={{ gap: 8 }}>
              {exclusions.map(([a, b]) => (
                <li key={`${a}:${b}`} className="panel row" style={{ justifyContent: "space-between", padding: "6px 6px 6px 14px" }}>
                  <span style={{ fontSize: 16, fontWeight: 600 }}>
                    {nameOf(a)} and {nameOf(b)}
                  </span>
                  <button
                    type="button"
                    className="x"
                    aria-label={`Remove rule for ${nameOf(a)} and ${nameOf(b)}`}
                    onClick={() => setExclusions(exclusions.filter(([x, y]) => !(x === a && y === b)))}
                  >
                    <XIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="sec" style={{ marginTop: 40 }}>
          {result && !result.ok && (
            <p className="error" role="alert">
              {result.error}
            </p>
          )}
          {result?.ok && result.message && <p className="ok">{result.message}</p>}
          <button type="button" className="ghostbtn" onClick={save} disabled={pending}>
            Save for later
          </button>
          <p className="mut center">Nobody sees who got whom. Not even you. Especially not you.</p>
        </div>
      </div>

      <Dock>
        {canDraw ? (
          <button type="button" className="slab brass" onClick={draw} disabled={pending}>
            {pending ? "Working…" : "Draw names"}
          </button>
        ) : (
          <button type="button" className="slab" aria-disabled="true">
            {name.trim() ? `Add ${3 - participants.length} more to draw` : "Name the event to draw"}
          </button>
        )}
      </Dock>
    </Stage>
  );
}
