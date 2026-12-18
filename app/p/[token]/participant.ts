import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { santa } from "@/lib/santa";
import { sessionCookie } from "@/lib/session-cookie";

/** For pages under a link: the link's view, or back to the PIN screen without a valid session. */
export async function signedIn(token: string) {
  // Clue dates and the spot reveal read the clock, so this is per-request.
  await connection();
  const s = santa();
  const view = await s.viewLink(token);
  if (!view) notFound();
  const session = (await cookies()).get(sessionCookie(token).name)?.value;
  if (!(await s.isSessionValid(token, session))) redirect(`/p/${token}`);
  return { s, ...view };
}
