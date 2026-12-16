"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { santa, SantaError } from "@/lib/santa";
import { sessionCookie } from "@/lib/session-cookie";

export type FormResult = { ok: true } | { ok: false; error: string } | null;

async function remember(token: string, session: string) {
  const { name, options } = sessionCookie(token);
  (await cookies()).set(name, session, options);
  refresh();
}

function userFacing(error: unknown): FormResult {
  if (error instanceof SantaError) return { ok: false, error: error.message };
  throw error;
}

export async function claimAction(token: string, _previous: FormResult, form: FormData): Promise<FormResult> {
  const pin = String(form.get("pin") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (pin !== confirm) return { ok: false, error: "The two PINs don't match. Try again." };
  try {
    const result = await santa().claim(token, pin);
    if (!result.ok) {
      return {
        ok: false,
        error: "Someone has just claimed this link. If that wasn't you, tell the organizer.",
      };
    }
    await remember(token, result.session);
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}

export async function unlockAction(token: string, _previous: FormResult, form: FormData): Promise<FormResult> {
  try {
    const result = await santa().unlock(token, String(form.get("pin") ?? ""));
    if (!result.ok) {
      if (result.reason === "not-claimed") {
        // The organizer reset the PIN while this page was open.
        refresh();
        return { ok: false, error: "Your PIN was reset. Choose a new one." };
      }
      return { ok: false, error: "That's not the right PIN." };
    }
    await remember(token, result.session);
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}

export async function saveWishlistAction(token: string, _previous: FormResult, form: FormData): Promise<FormResult> {
  const { name } = sessionCookie(token);
  const session = (await cookies()).get(name)?.value;
  try {
    await santa().saveWishlist(token, session, String(form.get("wishlist") ?? ""));
    return { ok: true };
  } catch (error) {
    return userFacing(error);
  }
}
