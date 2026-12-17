import { NextResponse, type NextRequest } from "next/server";
import { isAdminKey } from "@/lib/admin";

// The organizer page lives at /<ADMIN_KEY>/manage. A wrong key gets exactly
// the same 404 as any made-up URL, before any page rendering starts.
export function proxy(request: NextRequest) {
  const key = request.nextUrl.pathname.split("/")[1];
  if (!isAdminKey(decodeURIComponent(key))) {
    return NextResponse.rewrite(new URL("/_page-not-found", request.url));
  }
}

export const config = {
  matcher: ["/:key/manage", "/:key/manage/:path*"],
};
