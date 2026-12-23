// GET /api/auth/google: the "Continue with Google" button. Sends the browser to Google.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { encrypt } from "@/lib/auth/session";
import {
  callbackUrl, FLOW_COOKIE, googleEnabled, shortCookie, startGoogleSignIn,
} from "@/lib/auth/google";

export async function GET(request) {
  const cookieStore = await cookies();
  if (!googleEnabled()) redirect("/login?error=google-off");

  const { url, flow } = startGoogleSignIn(callbackUrl(request));
  cookieStore.set(FLOW_COOKIE, await encrypt({ flow }, "10m"), shortCookie);
  redirect(url);
}
