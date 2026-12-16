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
} as const;

const KEYS = {
  event: "ss:event",
  link: (token: string) => `ss:link:${token}`,
  claim: (token: string) => `ss:claim:${token}`,
  resets: (token: string) => `ss:resets:${token}`,
  wishlist: (participantId: string) => `ss:wish:${participantId}`,
};

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{10,64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ClaimResult = { ok: true; session: string } | { ok: false; reason: "already-claimed" };
export type UnlockResult = { ok: true; session: string } | { ok: false; reason: "not-claimed" | "wrong-pin" };

export function createSanta({ kv, secret }: { kv: KV; secret: string }) {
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
      await kv.del(tokens.flatMap((t) => [KEYS.link(t), KEYS.claim(t), KEYS.resets(t)]));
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
      const link = await requireLink(token);
      const expected = await currentSession(token);
      if (!session || !expected || !safeEqual(expected, session)) {
        throw new SantaError("Please enter your PIN again.");
      }
      const wishlist = text.trim();
      if (wishlist.length > LIMITS.wishlist) {
        throw new SantaError(`Keep your wishlist under ${LIMITS.wishlist} characters.`);
      }
      await kv.set(KEYS.wishlist(link.participantId), wishlist);
    },
  };
}

export type Santa = ReturnType<typeof createSanta>;

/** The app's instance, backed by Redis and keyed by ADMIN_KEY. */
export function santa(): Santa {
  const secret = process.env.ADMIN_KEY;
  if (!secret) throw new Error("ADMIN_KEY is not set. Add it in your Vercel project's environment variables.");
  return createSanta({ kv: getKV(), secret });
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
