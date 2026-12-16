import { beforeEach, describe, expect, it } from "vitest";
import { memoryKV } from "./kv";
import { createSanta, SantaError, type Santa, type SetupInput } from "./santa";

const setup: SetupInput = {
  name: "Friends Christmas",
  budget: "₹500",
  date: "2026-12-24",
  participants: [
    { id: "a", name: "Asha" },
    { id: "b", name: "Ben" },
    { id: "c", name: "Chitra" },
    { id: "d", name: "Dev" },
  ],
  exclusions: [["a", "b"]],
};

let santa: Santa;

async function drawnTokens() {
  await santa.saveSetup(setup);
  await santa.runDraw();
  const statuses = await santa.linkStatuses();
  return Object.fromEntries(statuses.map((s) => [s.participant.id, s.token]));
}

beforeEach(() => {
  santa = createSanta({ kv: memoryKV(), secret: "test-secret" });
});

describe("setup", () => {
  it("rejects duplicate names", async () => {
    await expect(
      santa.saveSetup({ ...setup, participants: [...setup.participants, { id: "e", name: "asha" }] }),
    ).rejects.toThrow(/listed twice/);
  });

  it("drops exclusions that point at nobody", async () => {
    const event = await santa.saveSetup({ ...setup, exclusions: [["a", "zzz"], ["a", "a"], ["b", "a"]] });
    expect(event.exclusions).toEqual([["b", "a"]]);
  });

  it("locks participants after the draw but still allows detail edits", async () => {
    await drawnTokens();
    await expect(santa.saveSetup(setup)).rejects.toThrow(SantaError);
    await santa.updateDetails({ name: "Renamed", budget: "₹700", date: "" });
    expect((await santa.getEvent())?.budget).toBe("₹700");
  });

  it("names the over-excluded person when a draw is impossible", async () => {
    await santa.saveSetup({ ...setup, exclusions: [["a", "b"], ["a", "c"]] });
    await expect(santa.runDraw()).rejects.toThrow(/^Asha:/);
  });
});

describe("links", () => {
  it("shows each person who they're buying for, honouring exclusions", async () => {
    const tokens = await drawnTokens();
    const recipients = new Set<string>();
    for (const [id, token] of Object.entries(tokens)) {
      const view = await santa.viewLink(token);
      expect(view?.participant.id).toBe(id);
      expect(view?.recipient.id).not.toBe(id);
      recipients.add(view!.recipient.id);
    }
    expect(recipients.size).toBe(4);
    expect((await santa.viewLink(tokens.a))?.recipient.id).not.toBe("b");
    expect((await santa.viewLink(tokens.b))?.recipient.id).not.toBe("a");
  });

  it("lets only the first visitor claim a link", async () => {
    const { a } = await drawnTokens();
    const first = await santa.claim(a, "1234");
    expect(first.ok).toBe(true);
    expect(await santa.claim(a, "9999")).toEqual({ ok: false, reason: "already-claimed" });
    expect((await santa.linkStatuses()).find((s) => s.participant.id === "a")?.claimed).toBe(true);
  });

  it("unlocks with the right PIN only", async () => {
    const { a } = await drawnTokens();
    expect(await santa.unlock(a, "1234")).toEqual({ ok: false, reason: "not-claimed" });
    await santa.claim(a, "1234");
    expect(await santa.unlock(a, "0000")).toEqual({ ok: false, reason: "wrong-pin" });
    const unlocked = await santa.unlock(a, "1234");
    expect(unlocked.ok && (await santa.isSessionValid(a, unlocked.session))).toBe(true);
  });

  it("rejects PINs that aren't 4 digits", async () => {
    const { a } = await drawnTokens();
    await expect(santa.claim(a, "12a4")).rejects.toThrow(/4 digits/);
    await expect(santa.claim(a, "12345")).rejects.toThrow(/4 digits/);
  });

  it("reset clears the PIN, logs out old sessions and is counted", async () => {
    const { a } = await drawnTokens();
    const claimed = await santa.claim(a, "1234");
    const oldSession = claimed.ok ? claimed.session : "";
    await santa.resetClaim("a");
    expect(await santa.isSessionValid(a, oldSession)).toBe(false);
    expect(await santa.isClaimed(a)).toBe(false);
    expect((await santa.claim(a, "5678")).ok).toBe(true);
    await santa.resetClaim("a");
    expect((await santa.linkStatuses()).find((s) => s.participant.id === "a")?.resets).toBe(2);
  });

  it("redraw cancels old links but keeps wishlists", async () => {
    const { a } = await drawnTokens();
    const claimed = await santa.claim(a, "1234");
    await santa.saveWishlist(a, claimed.ok ? claimed.session : "", "Books");
    await santa.cancelDraw();
    expect(await santa.viewLink(a)).toBeNull();
    expect(await santa.linkStatuses()).toEqual([]);
    await santa.runDraw();
    const fresh = await santa.linkStatuses();
    expect(fresh.every((s) => !s.claimed && s.resets === 0 && s.token !== a)).toBe(true);
    expect(await santa.getWishlist("a")).toBe("Books");
  });

  it("needs a valid session to save a wishlist", async () => {
    const { a } = await drawnTokens();
    await santa.claim(a, "1234");
    await expect(santa.saveWishlist(a, "forged", "Socks")).rejects.toThrow(/PIN/);
    await expect(santa.saveWishlist(a, undefined, "Socks")).rejects.toThrow(/PIN/);
  });

  it("treats unknown or malformed tokens as missing", async () => {
    await drawnTokens();
    expect(await santa.viewLink("not-a-real-token-123")).toBeNull();
    expect(await santa.viewLink("../../etc")).toBeNull();
  });
});
