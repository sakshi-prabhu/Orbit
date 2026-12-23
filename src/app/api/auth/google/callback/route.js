// GET /api/auth/google/callback: Google sends the browser back here.
// Ends in one of three places: /today or /settings (logged in), /login/connect (this email
// already has a password account), or /login with a message.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, decrypt, encrypt } from "@/lib/auth/session";
import {
  callbackUrl, CONNECT_COOKIE, finishGoogleSignIn, FLOW_COOKIE, googleEnabled, shortCookie,
} from "@/lib/auth/google";
import { findOrCreateGoogleUser } from "@/lib/data/users";

export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const cookieStore = await cookies();
  const flow = (await decrypt(cookieStore.get(FLOW_COOKIE)?.value))?.flow;
  cookieStore.delete(FLOW_COOKIE); // each sign-in can be used only once

  if (!googleEnabled()) redirect("/login?error=google-off");
  // No match = this browser didn't start this sign-in, or took over ten minutes.
  if (!flow || params.get("state") !== flow.state) redirect("/login?error=google-expired");
  if (params.get("error") === "access_denied") redirect("/login?error=google-cancelled");

  // redirect() works by throwing, so the try/catch only works out where to go.
  let next;
  try {
    const profile = await finishGoogleSignIn({
      code: params.get("code") ?? "",
      flow,
      redirectUri: callbackUrl(request),
    });
    const { user, needsPassword, conflict } = await findOrCreateGoogleUser(profile);
    if (conflict) {
      next = "/login?error=google-other";
    } else if (needsPassword) {
      cookieStore.set(CONNECT_COOKIE, await encrypt({ connect: profile }, "10m"), shortCookie);
      next = "/login/connect";
    } else {
      await createSession(user._id.toString());
      next = flow.to ?? "/today";
    }
  } catch (err) {
    console.error("Google sign-in failed:", err.message);
    next = "/login?error=google-failed";
  }
  redirect(next);
}
