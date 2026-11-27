import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  // Allow public login routes
  if (pathname === "/admin/login" || pathname === "/staff/login") {
    return response;
  }

  const isAdminRoute = pathname.startsWith("/admin");
  const isStaffRoute = pathname.startsWith("/staff");

  if (isAdminRoute || isStaffRoute) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = token ? await verifySessionToken(token) : null;

    if (!session) {
      const loginUrl = new URL(
        isAdminRoute ? "/admin/login" : "/staff/login",
        request.url
      );
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Optimistic role gate for /admin; server layouts & API routes also enforce DB permissions
    if (
      isAdminRoute &&
      !session.isSuperAdmin &&
      session.roleSlug !== "super-admin" &&
      session.roleSlug !== "manager" &&
      session.roleSlug !== "accountant"
    ) {
      return NextResponse.redirect(new URL("/staff/dashboard", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/staff/:path*"],
};
