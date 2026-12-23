"use server";
// Server Actions: functions the login and sign-up forms call directly.
// "use server" means this code only ever runs on the server, even though the
// form in the browser calls it like a normal function.
//
// Each action gets (previousState, formData) and returns a new state object,
// which the form uses to show error messages.
import bcrypt from "bcryptjs";
import * as z from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db/connect";
import User from "@/models/User";
import { createSession, decrypt, deleteSession } from "@/lib/auth/session";
import { CONNECT_COOKIE, googleEnabled } from "@/lib/auth/google";
import { clientIp } from "@/lib/auth/client-ip";
import { giveBackPasswordTry, takePasswordTry, takeSignup } from "@/lib/data/attempts";
import { connectGoogleUser } from "@/lib/data/users";
import { LoginSchema, SignupSchema } from "@/lib/auth/definitions";

export async function signup(prevState, formData) {
  const values = { name: formData.get("name"), email: formData.get("email") };

  // 1. Check the form.
  const typed = formData.get("password");
  const parsed = SignupSchema.safeParse({ ...values, password: typed });
  const errors = parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;
  // The form checks this too, but the server has the last word.
  if (typed !== formData.get("confirmPassword")) errors.confirmPassword = ["The passwords don't match."];
  if (!parsed.success || errors.confirmPassword) return { errors, values };
  const { name, email, password } = parsed.data;

  const tooMany = await takeSignup(await clientIp());
  if (tooMany) return { message: tooMany, values };

  // 2. Save the user, with a hash of the password (10 = how slow the hash is; slower is harder to crack).
  await connectDB();
  let user;
  try {
    user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  } catch (err) {
    if (err.code === 11000) {
      // 11000 = MongoDB "duplicate key": the unique email rule was broken.
      return { errors: { email: ["An account with this email already exists."] }, values };
    }
    throw err;
  }

  // 3. Log them in and go to the app.
  // redirect() works by throwing, so it must stay outside any try/catch.
  await createSession(user._id.toString());
  redirect("/today");
}

export async function login(prevState, formData) {
  const values = { email: formData.get("email") };

  const parsed = LoginSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, values };
  }
  const { email, password } = parsed.data;

  // Too many wrong passwords lately? Then don't even check this one.
  const ip = await clientIp();
  const tooMany = await takePasswordTry(email, ip);
  if (tooMany) return { message: tooMany, values };

  await connectDB();
  const user = await User.findOne({ email }).select("+passwordHash");

  // Same message whether the email or the password is wrong, so nobody can
  // use this form to find out which emails have accounts.
  // An account made with Google has no password, so it can't be opened from here.
  const ok = user?.passwordHash && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    const hint = googleEnabled() ? " If you joined with Google, use the Google button." : "";
    return { message: `Wrong email or password.${hint}`, values };
  }

  await giveBackPasswordTry(email, ip);
  await createSession(user._id.toString());
  redirect("/today");
}

// The form on /login/connect. Who Google said this is comes from our signed
// cookie, never from the form, so it can't be changed in the browser.
export async function connectGoogle(prevState, formData) {
  const cookieStore = await cookies();
  const profile = (await decrypt(cookieStore.get(CONNECT_COOKIE)?.value))?.connect;
  if (!profile) redirect("/login?error=google-expired");

  // The same limit as the login form, so this page isn't a way around it.
  const ip = await clientIp();
  const tooMany = await takePasswordTry(profile.email, ip);
  if (tooMany) return { errors: { password: [tooMany] } };

  const user = await connectGoogleUser(profile, String(formData.get("password") ?? ""));
  if (!user) return { errors: { password: ["Wrong password."] } };

  await giveBackPasswordTry(profile.email, ip);
  cookieStore.delete(CONNECT_COOKIE);
  await createSession(user._id.toString());
  redirect("/today");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
