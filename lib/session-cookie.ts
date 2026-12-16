/** Each participant link gets its own cookie, scoped to that link's path. */
export function sessionCookie(token: string) {
  return {
    name: `ss_${token}`,
    options: {
      path: `/p/${token}`,
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 60,
    },
  };
}
