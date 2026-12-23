// The session: how the server remembers who you are between requests.
//
// After you log in, we put a small signed token (a JWT) in a cookie.
// The token says "this is user 123" and is signed with SESSION_SECRET.
// The browser sends the cookie with every request, and we check the signature:
// if anyone edits the token, the signature no longer matches and we reject it.
// The token is signed, not encrypted, so it holds only the user id, nothing private.
import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "orbit_session";
const SESSION_DAYS = 7;

function getKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is missing. Add it to .env.local (see .env.example).");
  }
  return new TextEncoder().encode(secret);
}

// Make a signed token. It lasts as long as a login unless told otherwise.
export async function encrypt(payload, lifetime = `${SESSION_DAYS}d`) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(lifetime)
    .sign(getKey());
}

// Check a token. Returns its contents, or null if it is missing, edited or expired.
export async function decrypt(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

// Called after a successful login or sign-up.
export async function createSession(userId) {
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const token = await encrypt({ userId });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true, // browser JavaScript can't read it, so injected scripts can't steal it
    secure: process.env.NODE_ENV === "production", // https only once deployed
    sameSite: "lax", // not sent when other sites post to Orbit
    expires,
    path: "/",
  });
}

// Called on logout.
export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

// What the cookie says: { userId, iat }, or null. iat = when they logged in, in seconds.
// It can't tell whether the account still exists: use src/lib/auth/dal.js for that.
export async function getSession() {
  const cookieStore = await cookies();
  const payload = await decrypt(cookieStore.get(SESSION_COOKIE)?.value);
  return payload?.userId ? payload : null;
}
