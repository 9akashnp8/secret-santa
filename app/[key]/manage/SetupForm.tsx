"use client";

import { useState, useTransition } from "react";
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
    const exists = exclusions.some(
      ([a, b]) => (a === pairA && b === pairB) || (a === pairB && b === pairA),
    );
    if (!exists) setExclusions([...exclusions, [pairA, pairB]]);
    setPairA("");
    setPairB("");
  }

  function save() {
    startTransition(async () => setResult(await saveSetupAction(adminKey, input())));
  }

  function draw() {
    const ok = window.confirm(
      `Run the draw for ${participants.length} people?\n\nAfter this, nobody can be added or removed without a full redraw.`,
    );
    if (!ok) return;
    startTransition(async () => setResult(await saveAndDrawAction(adminKey, input())));
  }

  return (
    <>
      <div className="card">
        <h1>Set up the draw</h1>
        <p className="muted">
          Bookmark this page. It&rsquo;s the only way back in, and anyone with this address can
          manage the draw.
        </p>
        <label htmlFor="event-name">Event name</label>
        <input
          id="event-name"
          value={name}
          maxLength={80}
          placeholder="Friends Christmas 2026"
          onChange={(e) => setName(e.target.value)}
        />
        <div className="row" style={{ alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <label htmlFor="budget">Budget</label>
            <input
              id="budget"
              value={budget}
              maxLength={40}
              placeholder="₹500"
              onChange={(e) => setBudget(e.target.value)}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="date">Exchange date</label>
            <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Who&rsquo;s taking part ({participants.length})</h2>
        <p className="muted small">Include yourself. Separate several names with commas.</p>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            addNames();
          }}
        >
          <input
            aria-label="Name"
            value={newNames}
            placeholder="Asha, Ben, Chitra"
            onChange={(e) => setNewNames(e.target.value)}
          />
          <button type="submit" className="secondary" disabled={!newNames.trim()}>
            Add
          </button>
        </form>
        {participants.length > 0 && (
          <ul className="list">
            {participants.map((p) => (
              <li key={p.id}>
                <span>{p.name}</span>
                <button
                  type="button"
                  className="ghost"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => removePerson(p.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2>Who shouldn&rsquo;t draw each other</h2>
        <p className="muted small">
          Couples, siblings, last year&rsquo;s pairs. Works both ways. Optional.
        </p>
        {participants.length >= 2 ? (
          <div className="row">
            <select aria-label="First person" value={pairA} onChange={(e) => setPairA(e.target.value)}>
              <option value="">Person…</option>
              {participants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select aria-label="Second person" value={pairB} onChange={(e) => setPairB(e.target.value)}>
              <option value="">Person…</option>
              {participants
                .filter((p) => p.id !== pairA)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              className="secondary"
              disabled={!pairA || !pairB || pairA === pairB}
              onClick={addExclusion}
            >
              Add
            </button>
          </div>
        ) : (
          <p className="muted small">Add people first.</p>
        )}
        {exclusions.length > 0 && (
          <ul className="list">
            {exclusions.map(([a, b]) => (
              <li key={`${a}:${b}`}>
                <span>
                  {nameOf(a)} &harr; {nameOf(b)}
                </span>
                <button
                  type="button"
                  className="ghost"
                  aria-label={`Remove rule for ${nameOf(a)} and ${nameOf(b)}`}
                  onClick={() =>
                    setExclusions(exclusions.filter(([x, y]) => !(x === a && y === b)))
                  }
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <div className="actions" style={{ marginTop: 0 }}>
          <button type="button" onClick={draw} disabled={pending || participants.length < 3}>
            {pending ? "Working…" : "Run the draw"}
          </button>
          <button type="button" className="secondary" onClick={save} disabled={pending}>
            Save for later
          </button>
        </div>
        {participants.length < 3 && (
          <p className="muted small" style={{ marginTop: "0.75rem" }}>
            You need at least 3 people.
          </p>
        )}
        {result && !result.ok && (
          <p className="error" role="alert">
            {result.error}
          </p>
        )}
        {result?.ok && result.message && <p className="success">{result.message}</p>}
        <p className="muted small" style={{ marginTop: "0.75rem" }}>
          Nobody, including you, will see the pairs. Each person gets their own link and only sees
          who they drew.
        </p>
      </div>
    </>
  );
}
