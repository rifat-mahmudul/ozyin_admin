import { NextRequest, NextResponse } from "next/server";

const ACCESS_TOKEN_COOKIE = "OZYIN_access_token";
const CSRF_TOKEN_COOKIE = "OZYIN_csrf_token";

/**
 * Edge/Server request proxy to eliminate unauthenticated dashboard layout flashes.
 * Checks for OZYIN session cookies before rendering /admin routes.
 * Note: Role verification (ADMIN) & token signature validation remain enforced
 * by both the backend API and AdminAuthGuard.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const hasAccessCookie = Boolean(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value);
  const hasCsrfCookie = Boolean(request.cookies.get(CSRF_TOKEN_COOKIE)?.value);
  const hasSessionHint = hasAccessCookie || hasCsrfCookie;

  if (pathname.startsWith("/admin")) {
    if (!hasSessionHint) {
      const loginUrl = new URL("/login", request.url);
      const nextTarget = `${pathname}${search}`;
      if (nextTarget && nextTarget !== "/admin") {
        loginUrl.searchParams.set("next", nextTarget);
      }
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
