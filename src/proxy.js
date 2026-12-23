// Proxy runs before every page request (it used to be called "middleware").
// Here it does one quick check: is there a valid session cookie?
// If not, it sends the visitor to /login before the page even starts loading.
// The front page "/" is the other way round: it's for visitors, so someone who
// is logged in goes straight to Today.
//
// This is only the first gate. It checks the cookie's signature but not the
// database, so pages and API routes still check for themselves through
// src/lib/auth/dal.js.
import { NextResponse } from "next/server";
import { decrypt, SESSION_COOKIE } from "@/lib/auth/session";

const PUBLIC_PAGES = ["/login", "/login/connect", "/signup", "/privacy"];

export default async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PAGES.includes(pathname)) return NextResponse.next();

  const session = await decrypt(request.cookies.get(SESSION_COOKIE)?.value);
  if (pathname === "/") {
    return session?.userId ? NextResponse.redirect(new URL("/today", request.nextUrl)) : NextResponse.next();
  }
  if (!session?.userId) {
    return NextResponse.redirect(new URL("/login", request.nextUrl));
  }
  return NextResponse.next();
}

// Where the proxy does NOT run: API routes (they answer 401 themselves),
// Next.js internals, and public files such as icons, sounds, the manifest and
// the offline page (which must load even when nobody is logged in).
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|manifest.json|offline.html|icons/|sounds/|.*\\.(?:png|jpg|svg|ico|webp|mp3|wav|js|json)$).*)",
  ],
};
