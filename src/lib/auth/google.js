// "Continue with Google", using Google's standard sign-in (OpenID Connect).
//
//   1. /api/auth/google sends the browser to Google, with a few random values
//      that we also keep in a short-lived cookie.
//   2. The person picks their account on Google's own page. Orbit never sees
//      their Google password.
//   3. Google sends them back to /api/auth/google/callback with a one-time code.
//   4. Our server swaps the code for an "ID token": a note signed by Google that
//      says who this is. We check the signature before believing it.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export const CALLBACK_PATH = "/api/auth/google/callback";
// Holds the random values between steps 1 and 3.
export const FLOW_COOKIE = "orbit_google_flow";
// Holds who Google said this is, while we ask for the Orbit password (see /login/connect).
export const CONNECT_COOKIE = "orbit_google_connect";

// Options for both cookies: ten minutes, and out of reach of browser JavaScript.
export const shortCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax", // must be sent when Google sends the browser back to us
  maxAge: 10 * 60,
  path: "/",
};

// Google's public keys, fetched once and remembered.
const googleKeys = createRemoteJWKSet(new URL(KEYS_URL));

// The button only shows when both settings are filled in.
export function googleEnabled() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

// Where Google sends people back. It must match an address listed in Google Cloud
// Console exactly. Online, set APP_URL, because behind a host's proxy the server
// may not see its own public address.
export function callbackUrl(request) {
  return new URL(CALLBACK_PATH, process.env.APP_URL || request.nextUrl.origin).toString();
}

const random = () => randomBytes(32).toString("base64url");

// Step 1: the address to send the browser to, and the values to remember.
export function startGoogleSignIn(redirectUri) {
  const flow = {
    state: random(), // comes back with the browser: proves this browser started the sign-in
    nonce: random(), // comes back inside the ID token: proves it was made for this sign-in
    verifier: random(), // sent with the code: a stolen code is useless without it (PKCE)
  };
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account", // always let people choose which Google account
  }).toString();
  return { url: url.toString(), flow };
}

// Step 4: swap the code for the person's details. Throws if anything doesn't check out.
export async function finishGoogleSignIn({ code, flow, redirectUri }) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      code_verifier: flow.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.id_token) {
    throw new Error(`Google refused the sign-in code (${res.status} ${body.error ?? "no ID token"})`);
  }

  const { payload } = await jwtVerify(body.id_token, googleKeys, {
    issuer: ISSUERS,
    audience: process.env.GOOGLE_CLIENT_ID, // made for Orbit, not for some other site
    algorithms: ["RS256"],
    requiredClaims: ["sub", "exp"],
  });
  if (payload.nonce !== flow.nonce) throw new Error("Google's ID token is for another sign-in");
  if (!payload.email || payload.email_verified !== true) {
    throw new Error("Google hasn't confirmed this email address");
  }

  const email = payload.email.trim().toLowerCase();
  return {
    googleId: payload.sub, // never changes, even if the person's email does
    email,
    name: (payload.name?.trim() || email.split("@")[0]).slice(0, 100),
  };
}
