import { randomInt } from "node:crypto";

export type Exclusion = readonly [string, string];

/** Picks a random integer in [0, max). Injectable so tests can be deterministic. */
export type RandomInt = (max: number) => number;

export class DrawError extends Error {
  /** The participant who caused the problem, when there is a single culprit. */
  readonly participantId?: string;

  constructor(message: string, participantId?: string) {
    super(message);
    this.name = "DrawError";
    this.participantId = participantId;
  }
}

export const MIN_PARTICIPANTS = 3;

// Backtracking is exponential in the worst case. Friend groups are small, so
// this cap is only hit by exclusion lists that make a loop impossible anyway.
const MAX_STEPS = 2_000_000;

/**
 * Draws Secret Santa as one single loop: A gives to B, B gives to C, ...,
 * and the last person gives back to A. Nobody draws themselves, and
 * exclusions apply both ways (if A can't draw B, B can't draw A either).
 *
 * Returns a map of giver id -> recipient id.
 * Throws DrawError when no valid loop exists.
 */
export function drawLoop(
  ids: readonly string[],
  exclusions: readonly Exclusion[],
  random: RandomInt = randomInt,
): Map<string, string> {
  if (new Set(ids).size !== ids.length) {
    throw new DrawError("Every participant must be listed once.");
  }
  if (ids.length < MIN_PARTICIPANTS) {
    throw new DrawError(`You need at least ${MIN_PARTICIPANTS} people for a draw.`);
  }

  const blocked = new Set<string>();
  for (const [a, b] of exclusions) {
    blocked.add(`${a}\u0000${b}`);
    blocked.add(`${b}\u0000${a}`);
  }
  const allowed = (from: string, to: string) =>
    from !== to && !blocked.has(`${from}\u0000${to}`);

  // In a loop of 3+ people everyone has two different neighbours: the person
  // they give to and the person they get from. Catch the obvious case early
  // so the organizer gets a message that names who is over-excluded.
  for (const id of ids) {
    const partners = ids.filter((other) => allowed(id, other)).length;
    if (partners < 2) {
      throw new DrawError(
        "Too many exclusions for this person: they need at least two people they're allowed to draw.",
        id,
      );
    }
  }

  const order = shuffle(ids, random);
  const start = order[0];
  const path = [start];
  const used = new Set([start]);
  let steps = 0;

  const extend = (): boolean => {
    if (++steps > MAX_STEPS) return false;
    const last = path[path.length - 1];
    if (path.length === order.length) return allowed(last, start);
    for (const next of order) {
      if (used.has(next) || !allowed(last, next)) continue;
      path.push(next);
      used.add(next);
      if (extend()) return true;
      path.pop();
      used.delete(next);
    }
    return false;
  };

  if (!extend()) {
    throw new DrawError(
      "These exclusions make a single loop impossible. Remove one or two and try again.",
    );
  }

  const result = new Map<string, string>();
  path.forEach((giver, i) => result.set(giver, path[(i + 1) % path.length]));
  return result;
}

function shuffle<T>(items: readonly T[], random: RandomInt): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
