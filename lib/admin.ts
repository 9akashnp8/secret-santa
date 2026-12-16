import { safeEqual } from "./secrets";

/** True when `key` matches the ADMIN_KEY environment variable. */
export function isAdminKey(key: string | undefined): boolean {
  const expected = process.env.ADMIN_KEY;
  return Boolean(expected && key && safeEqual(key, expected));
}
