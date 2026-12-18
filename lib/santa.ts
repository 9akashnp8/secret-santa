import { DEFAULT_TIME_ZONE, localNow, type LocalNow } from "./clock";
import { DrawError, drawLoop } from "./draw";
import { getKV, type KV } from "./kv";
import { hashPin, PIN_PATTERN, randomToken, safeEqual, sessionValue, verifyPin } from "./secrets";

export interface Participant {
  id: string;
  name: string;
}

export interface EventDetails {
  name: string;
  /** Free text so any currency works, e.g. "₹500" or "$20". */
  budget: string;
  /** YYYY-MM-DD, or empty. */
  date: string;
}

export interface EventRecord extends EventDetails {
  participants: Participant[];
  exclusions: [string, string][];
  draw: { drawnAt: string; links: Record<string, string> } | null;
}

export interface SetupInput extends EventDetails {
  participants: Participant[];
  exclusions: [string, string][];
}

export interface LinkStatus {
  participant: Participant;
  token: string;
  claimed: boolean;
  resets: number;
}

export interface LinkView {
  event: EventRecord;
  participant: Participant;
  recipient: Participant;
}

export interface Clue {
  id: string;
  /** YYYY-MM-DD: the day it turns up for everyone. */
  date: string;
  text: string;
}

/** Where the get-together is, and the clues leading up to it. Written by the organizer. */
export interface PartyPlan {
  place: string;
  /** An https link to a map, or empty. */
  mapUrl: string;
  /** YYYY-MM-DD and HH:MM in the event's time zone. */
  revealDate: string;
  revealTime: string;
  /** Free text, e.g. "4 pm". */
  meetAt: string;
  lookFor: string;
  clues: Clue[];
  /** Shown as a checklist once the spot is out. */
  bring: string[];
}

export const EMPTY_PLAN: PartyPlan = {
  place: "",
  mapUrl: "",
  revealDate: "",
  revealTime: "09:00",
  meetAt: "",
  lookFor: "",
  clues: [],
  bring: [],
};

export interface OpenClue {
  number: number;
  date: string;
  text: string;
  isNew: boolean;
}

/** What a participant may know about the party right now. Locked clues and the spot carry no text. */
export interface PartyView {
  today: string;
  total: number;
  open: OpenClue[];
  locked: { number: number; date: string }[];
  revealDate: string;
  revealTime: string;
  spot: { place: string; mapUrl: string; meetAt: string; lookFor: string; bring: string[] } | null;
}

/** A problem the organizer or participant can fix; the message is shown to them. */
export class SantaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SantaError";
  }
}

export const LIMITS = {
  eventName: 80,
  budget: 40,
  personName: 40,
  participants: 50,
  wishlist: 1000,
  place: 80,
  mapUrl: 400,
  meetAt: 40,
  lookFor: 60,
  clues: 12,
  clue: 200,
  bring: 12,
  bringItem: 60,
  guess: 120,
} as const;

const KEYS = {
  event: "ss:event",
  link: (token: string) => `ss:link:${token}`,
  claim: (token: string) => `ss:claim:${token}`,
  resets: (token: string) => `ss:resets:${token}`,
  wishlist: (participantId: string) => `ss:wish:${participantId}`,
  seen: (token: string) => `ss:seen:${token}`,
  party: "ss:party",
  guess: (participantId: string) => `ss:guess:${participantId}`,
};

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{10,64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export type ClaimResult = { ok: true; session: string } | { ok: false; reason: "already-claimed" };
export type UnlockResult = { ok: true; session: string } | { ok: false; reason: "not-claimed" | "wrong-pin" };

export interface SantaOptions {
  kv: KV;
  secret: string;
  /** Injectable for tests. */
  now?: () => Date;
  timeZone?: string;
}

export function createSanta({ kv, secret, now = () => new Date(), timeZone = DEFAULT_TIME_ZONE }: SantaOptions) {
  const clock = (): LocalNow => localNow(now(), timeZone);

  async function getPlan(): Promise<PartyPlan> {
    const raw = await kv.get(KEYS.party);
    return raw ? { ...EMPTY_PLAN, ...(JSON.parse(raw) as Partial<PartyPlan>) } : EMPTY_PLAN;
  }

  function isSpotOut(plan: PartyPlan, at: LocalNow): boolean {
    if (!plan.place || !plan.revealDate) return false;
    return at.date > plan.revealDate || (at.date === plan.revealDate && at.time >= plan.revealTime);
  }

  async function getEvent(): Promise<EventRecord | null> {
    const raw = await kv.get(KEYS.event);
    return raw ? (JSON.parse(raw) as EventRecord) : null;
  }

  async function putEvent(event: EventRecord) {
    await kv.set(KEYS.event, JSON.stringify(event));
  }

  async function requireEvent(): Promise<EventRecord> {
    const event = await getEvent();
    if (!event) throw new SantaError("Set up the event first.");
    return event;
  }

  async function getLink(token: string) {
    if (!TOKEN_PATTERN.test(token)) return null;
    const raw = await kv.get(KEYS.link(token));
    return raw ? (JSON.parse(raw) as { participantId: string; recipientId: string }) : null;
  }

  async function requireLink(token: string) {
    const link = await getLink(token);
    if (!link) throw new SantaError("This link is no longer valid. Ask the organizer for your new one.");
    return link;
  }

  async function currentSession(token: string): Promise<string | null> {
    const pinHash = await kv.get(KEYS.claim(token));
    return pinHash ? sessionValue(token, pinHash, secret) : null;
  }

  /** The link, if `session` is the cookie of whoever holds its PIN. */
  async function requireSession(token: string, session: string | undefined) {
    const link = await requireLink(token);
    const expected = await currentSession(token);
    if (!session || !expected || !safeEqual(expected, session)) {
      throw new SantaError("Please enter your PIN again.");
    }
    return link;
  }

  return {
    getEvent,

    /** Saves the event before the draw. Participants and exclusions are locked after it. */
    async saveSetup(input: SetupInput): Promise<EventRecord> {
      const existing = await getEvent();
      if (existing?.draw) {
        throw new SantaError("The draw has already happened. Redraw to change who's taking part.");
      }
      const event: EventRecord = { ...validateSetup(input), draw: null };
      await putEvent(event);
      return event;
    },

    /** Name, budget and date can change at any time, even after the draw. */
    async updateDetails(details: EventDetails): Promise<void> {
      const event = await requireEvent();
      await putEvent({ ...event, ...validateDetails(details) });
    },

    async runDraw(): Promise<void> {
      const event = await requireEvent();
      if (event.draw) throw new SantaError("The draw has already happened.");

      let pairs: Map<string, string>;
      try {
        pairs = drawLoop(
          event.participants.map((p) => p.id),
          event.exclusions,
        );
      } catch (error) {
        if (!(error instanceof DrawError)) throw error;
        const who = event.participants.find((p) => p.id === error.participantId);
        throw new SantaError(who ? `${who.name}: ${error.message}` : error.message);
      }

      const links: Record<string, string> = {};
      for (const [participantId, recipientId] of pairs) {
        const token = randomToken();
        links[participantId] = token;
        await kv.set(KEYS.link(token), JSON.stringify({ participantId, recipientId }));
      }
      await putEvent({ ...event, draw: { drawnAt: new Date().toISOString(), links } });
    },

    /** Cancels every link, claim and reset count. Participants, exclusions and wishlists stay. */
    async cancelDraw(): Promise<void> {
      const event = await requireEvent();
      if (!event.draw) return;
      const tokens = Object.values(event.draw.links);
      await putEvent({ ...event, draw: null });
      await kv.del(tokens.flatMap((t) => [KEYS.link(t), KEYS.claim(t), KEYS.resets(t), KEYS.seen(t)]));
    },

    async linkStatuses(): Promise<LinkStatus[]> {
      const event = await getEvent();
      if (!event?.draw) return [];
      const links = event.draw.links;
      const rows = event.participants.filter((p) => links[p.id]);
      const tokens = rows.map((p) => links[p.id]);
      const [claims, resets] = await Promise.all([
        kv.mget(tokens.map(KEYS.claim)),
        kv.mget(tokens.map(KEYS.resets)),
      ]);
      return rows.map((participant, i) => ({
        participant,
        token: tokens[i],
        claimed: claims[i] !== null,
        resets: Number(resets[i] ?? 0),
      }));
    },

    /** Clears a participant's PIN so their link can be claimed again. Counted and shown to the organizer. */
    async resetClaim(participantId: string): Promise<void> {
      const event = await requireEvent();
      const token = event.draw?.links[participantId];
      if (!token) throw new SantaError("That person has no link to reset.");
      await kv.del([KEYS.claim(token)]);
      await kv.incr(KEYS.resets(token));
    },

    /** Everything a participant's page shows. Null when the token isn't a current link. */
    async viewLink(token: string): Promise<LinkView | null> {
      const [link, event] = await Promise.all([getLink(token), getEvent()]);
      if (!link || !event?.draw || event.draw.links[link.participantId] !== token) return null;
      const participant = event.participants.find((p) => p.id === link.participantId);
      const recipient = event.participants.find((p) => p.id === link.recipientId);
      if (!participant || !recipient) return null;
      return { event, participant, recipient };
    },

    async isClaimed(token: string): Promise<boolean> {
      return (await kv.get(KEYS.claim(token))) !== null;
    },

    /** First visit: sets the PIN. Fails if someone already claimed the link. */
    async claim(token: string, pin: string): Promise<ClaimResult> {
      await requireLink(token);
      if (!PIN_PATTERN.test(pin)) throw new SantaError("Your PIN must be exactly 4 digits.");
      const pinHash = hashPin(pin);
      const claimed = await kv.set(KEYS.claim(token), pinHash, { onlyIfMissing: true });
      if (!claimed) return { ok: false, reason: "already-claimed" };
      return { ok: true, session: sessionValue(token, pinHash, secret) };
    },

    /** Later visits: checks the PIN. */
    async unlock(token: string, pin: string): Promise<UnlockResult> {
      await requireLink(token);
      const pinHash = await kv.get(KEYS.claim(token));
      if (!pinHash) return { ok: false, reason: "not-claimed" };
      if (!verifyPin(pin, pinHash)) return { ok: false, reason: "wrong-pin" };
      return { ok: true, session: sessionValue(token, pinHash, secret) };
    },

    async isSessionValid(token: string, session: string | undefined): Promise<boolean> {
      if (!session) return false;
      const expected = await currentSession(token);
      return expected !== null && safeEqual(expected, session);
    },

    async getWishlist(participantId: string): Promise<string> {
      return (await kv.get(KEYS.wishlist(participantId))) ?? "";
    },

    async saveWishlist(token: string, session: string | undefined, text: string): Promise<void> {
      const link = await requireSession(token, session);
      const wishlist = text.trim();
      if (wishlist.length > LIMITS.wishlist) {
        throw new SantaError(`Keep your wishlist under ${LIMITS.wishlist} characters.`);
      }
      await kv.set(KEYS.wishlist(link.participantId), wishlist);
    },

    /** The big shake happens once per link; after that the page opens straight to the return view. */
    async hasSeen(token: string): Promise<boolean> {
      return (await kv.get(KEYS.seen(token))) !== null;
    },

    async markSeen(token: string, session: string | undefined): Promise<void> {
      await requireSession(token, session);
      await kv.set(KEYS.seen(token), "1");
    },

    clock,

    /** The organizer's full plan, spot included. Never send this to a participant. */
    getPlan,

    async savePlan(input: PartyPlan): Promise<PartyPlan> {
      const plan = validatePlan(input);
      await kv.set(KEYS.party, JSON.stringify(plan));
      return plan;
    },

    async partyView(): Promise<PartyView> {
      const [plan, at] = [await getPlan(), clock()];
      const numbered = plan.clues.map((clue, i) => ({ ...clue, number: i + 1 }));
      const open = numbered.filter((c) => c.date <= at.date);
      const spotOut = isSpotOut(plan, at);
      return {
        today: at.date,
        total: numbered.length,
        open: open.map((c) => ({ number: c.number, date: c.date, text: c.text, isNew: c.date === at.date })),
        locked: numbered.filter((c) => c.date > at.date).map((c) => ({ number: c.number, date: c.date })),
        revealDate: plan.place ? plan.revealDate : "",
        revealTime: plan.revealTime,
        spot: spotOut
          ? { place: plan.place, mapUrl: plan.mapUrl, meetAt: plan.meetAt, lookFor: plan.lookFor, bring: plan.bring }
          : null,
      };
    },

    async getGuess(participantId: string): Promise<string> {
      return (await kv.get(KEYS.guess(participantId))) ?? "";
    },

    /** One guess per person, no take-backs. Closed once the spot is out. */
    async sealGuess(token: string, session: string | undefined, text: string): Promise<void> {
      const link = await requireSession(token, session);
      const guess = text.trim();
      if (!guess) throw new SantaError("Write a guess first.");
      if (guess.length > LIMITS.guess) throw new SantaError(`Keep your guess under ${LIMITS.guess} characters.`);
      if (isSpotOut(await getPlan(), clock())) throw new SantaError("Too late. The spot is already out.");
      const sealed = await kv.set(KEYS.guess(link.participantId), guess, { onlyIfMissing: true });
      if (!sealed) throw new SantaError("You already sealed a guess. No take-backs.");
    },

    /** How many people have sealed a guess. The guesses stay hidden until the spot is out. */
    async guessCount(): Promise<{ sealed: number; of: number }> {
      const event = await getEvent();
      const people = event?.participants ?? [];
      const guesses = await kv.mget(people.map((p) => KEYS.guess(p.id)));
      return { sealed: guesses.filter((g) => g !== null).length, of: people.length };
    },

    /** Everyone's guesses, but only once the spot is out. */
    async revealedGuesses(): Promise<{ name: string; guess: string }[] | null> {
      const [plan, event] = await Promise.all([getPlan(), getEvent()]);
      if (!isSpotOut(plan, clock()) || !event) return null;
      const guesses = await kv.mget(event.participants.map((p) => KEYS.guess(p.id)));
      return event.participants
        .map((p, i) => ({ name: p.name, guess: guesses[i] ?? "" }))
        .filter((row) => row.guess);
    },
  };
}

export type Santa = ReturnType<typeof createSanta>;

/** The app's instance, backed by Redis and keyed by ADMIN_KEY. */
export function santa(): Santa {
  const secret = process.env.ADMIN_KEY;
  if (!secret) throw new Error("ADMIN_KEY is not set. Add it in your Vercel project's environment variables.");
  return createSanta({ kv: getKV(), secret, timeZone: process.env.EVENT_TIME_ZONE || DEFAULT_TIME_ZONE });
}

function validateDetails(details: EventDetails): EventDetails {
  const name = String(details.name ?? "").trim();
  const budget = String(details.budget ?? "").trim();
  const date = String(details.date ?? "").trim();
  if (!name) throw new SantaError("Give the event a name.");
  if (name.length > LIMITS.eventName) throw new SantaError("The event name is too long.");
  if (budget.length > LIMITS.budget) throw new SantaError("The budget is too long.");
  if (date && !DATE_PATTERN.test(date)) throw new SantaError("The date doesn't look right.");
  return { name, budget, date };
}

function validateSetup(input: SetupInput): SetupInput {
  const details = validateDetails(input);

  if (!Array.isArray(input.participants)) throw new SantaError("Add some participants.");
  if (input.participants.length > LIMITS.participants) {
    throw new SantaError(`At most ${LIMITS.participants} people can take part.`);
  }
  const seenNames = new Set<string>();
  const seenIds = new Set<string>();
  const participants = input.participants.map((p) => {
    const id = String(p.id ?? "");
    const name = String(p.name ?? "").trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || seenIds.has(id)) throw new SantaError("Something went wrong with the participant list. Reload and try again.");
    if (!name) throw new SantaError("Every participant needs a name.");
    if (name.length > LIMITS.personName) throw new SantaError(`"${name}" is too long for a name.`);
    const key = name.toLocaleLowerCase();
    if (seenNames.has(key)) throw new SantaError(`"${name}" is listed twice. Give them different names.`);
    seenIds.add(id);
    seenNames.add(key);
    return { id, name };
  });

  const seenPairs = new Set<string>();
  const exclusions: [string, string][] = [];
  for (const pair of Array.isArray(input.exclusions) ? input.exclusions : []) {
    const [a, b] = Array.isArray(pair) ? pair.map(String) : [];
    if (!seenIds.has(a) || !seenIds.has(b) || a === b) continue;
    const key = [a, b].sort().join("\u0000");
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);
    exclusions.push([a, b]);
  }

  return { ...details, participants, exclusions };
}

function validatePlan(input: PartyPlan): PartyPlan {
  const text = (value: unknown, max: number, label: string) => {
    const v = String(value ?? "").trim();
    if (v.length > max) throw new SantaError(`${label} is too long.`);
    return v;
  };
  const place = text(input.place, LIMITS.place, "The place");
  const mapUrl = text(input.mapUrl, LIMITS.mapUrl, "The map link");
  const revealDate = text(input.revealDate, 10, "The reveal date");
  const revealTime = text(input.revealTime, 5, "The reveal time") || EMPTY_PLAN.revealTime;
  const meetAt = text(input.meetAt, LIMITS.meetAt, "The meeting time");
  const lookFor = text(input.lookFor, LIMITS.lookFor, "What to look for");

  if (mapUrl && !/^https:\/\/\S+$/i.test(mapUrl)) {
    throw new SantaError("The map link should start with https://");
  }
  if (revealDate && !DATE_PATTERN.test(revealDate)) throw new SantaError("The reveal date doesn't look right.");
  if (!TIME_PATTERN.test(revealTime)) throw new SantaError("The reveal time doesn't look right.");
  if (place && !revealDate) throw new SantaError("Pick the day the spot is revealed.");

  const rawClues = Array.isArray(input.clues) ? input.clues : [];
  const clues = rawClues
    .map((c, i) => ({
      id: /^[A-Za-z0-9_-]{1,64}$/.test(String(c?.id ?? "")) ? String(c.id) : `c${i}`,
      date: String(c?.date ?? "").trim(),
      text: String(c?.text ?? "").trim(),
    }))
    .filter((c) => c.text || c.date);
  if (clues.length > LIMITS.clues) throw new SantaError(`At most ${LIMITS.clues} clues.`);
  clues.forEach((c, i) => {
    if (!c.text) throw new SantaError(`Clue ${i + 1} needs some words.`);
    if (c.text.length > LIMITS.clue) throw new SantaError(`Clue ${i + 1} is too long.`);
    if (!DATE_PATTERN.test(c.date)) throw new SantaError(`Pick a date for clue ${i + 1}.`);
  });
  clues.sort((a, b) => a.date.localeCompare(b.date));

  const seen = new Set<string>();
  const bring: string[] = [];
  for (const raw of Array.isArray(input.bring) ? input.bring : []) {
    const item = String(raw ?? "").trim();
    if (!item || seen.has(item.toLocaleLowerCase())) continue;
    if (item.length > LIMITS.bringItem) throw new SantaError(`"${item}" is too long.`);
    seen.add(item.toLocaleLowerCase());
    bring.push(item);
  }
  if (bring.length > LIMITS.bring) throw new SantaError(`At most ${LIMITS.bring} things to bring.`);

  return { place, mapUrl, revealDate, revealTime, meetAt, lookFor, clues, bring };
}
