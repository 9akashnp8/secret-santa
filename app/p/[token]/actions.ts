"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { santa, SantaError } from "@/lib/santa";
import { sessionCookie } from "@/lib/session-cookie";

export type FormResult = { ok: true } | { ok: false; error: string } | null;

async function remember(token: string, session: string) {
  const { name, options } = sessionCookie(token);
  (await cookies()).set(name, session, options);
}

async function currentSession(token: string) {
  return (await cookies()).get(sessionCookie(token).name)?.value;
}

function userFacing(error: unknown): FormResult {
  if (error instanceof SantaError) return { ok: false, error: error.message };
  throw error;
}

// Setting the cookie re-renders the page, so the PIN screens check first and
// only remember the phone when the person taps on to the next screen.

/** Sets the PIN, without logging in yet. */
export async function claimAction(token: string, pin: string, confirm: string): Promise<FormResult> {
  if (pin !== confirm) return { ok: false, error: "Those two didn’t match. Start again." };
  try {
    const result = await santa().claim(token, pin);
    if (!result.ok) {
      return { ok: false, error: "Someone just claimed this link. If that wasn’t you, tell the organizer." };
    }
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}

/** Checks the PIN, without logging in yet. A wrong PIN comes back as "wrong-pin". */
export async function checkPinAction(token: string, pin: string): Promise<FormResult> {
  try {
    const result = await santa().unlock(token, pin);
    if (result.ok) return { ok: true };
    if (result.reason === "not-claimed") {
      // The organizer reset the PIN while this page was open.
      refresh();
      return { ok: false, error: "Your PIN was reset. Choose a new one." };
    }
    return { ok: false, error: "wrong-pin" };
  } catch (error) {
    return userFacing(error);
  }
}

/** Remembers this phone for the link. The page re-renders as the next screen. */
export async function enterAction(token: string, pin: string): Promise<FormResult> {
  try {
    const result = await santa().unlock(token, pin);
    if (!result.ok) {
      refresh();
      return { ok: false, error: "Please enter your PIN again." };
    }
    await remember(token, result.session);
    refresh();
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}

export async function saveWishlistAction(token: string, text: string): Promise<FormResult> {
  try {
    await santa().saveWishlist(token, await currentSession(token), text);
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}

export async function markSeenAction(token: string): Promise<FormResult> {
  try {
    await santa().markSeen(token, await currentSession(token));
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}

export async function sealGuessAction(token: string, text: string): Promise<FormResult> {
  try {
    await santa().sealGuess(token, await currentSession(token), text);
    refresh();
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}
