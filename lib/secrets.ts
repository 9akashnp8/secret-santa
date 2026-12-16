import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export const PIN_PATTERN = /^\d{4}$/;

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  return safeEqual(scryptSync(pin, salt, 32).toString("hex"), hash);
}

/** An unguessable token for participant links and ids. */
export function randomToken(bytes = 16): string {
  return randomBytes(bytes).toString("base64url");
}

/** Constant-time string comparison that also works for different lengths. */
export function safeEqual(a: string, b: string): boolean {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * The value stored in a participant's cookie once they've entered their PIN.
 * It's tied to the current PIN hash, so an organizer reset (which clears the
 * PIN) logs out every device that had the link open.
 */
export function sessionValue(token: string, pinHash: string, secret: string): string {
  return createHmac("sha256", secret).update(`${token}\u0000${pinHash}`).digest("base64url");
}
