"use server";
// Server Actions: functions the login and sign-up forms call directly.
// "use server" means this code only ever runs on the server, even though the
// form in the browser calls it like a normal function.
//
// Each action gets (previousState, formData) and returns a new state object,
// which the form uses to show error messages.
import bcrypt from "bcryptjs";
import * as z from "zod";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db/connect";
import User from "@/models/User";
import { createSession, deleteSession } from "@/lib/auth/session";
import { LoginSchema, SignupSchema } from "@/lib/auth/definitions";

export async function signup(prevState, formData) {
  const values = { name: formData.get("name"), email: formData.get("email") };

  // 1. Check the form.
  const parsed = SignupSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, values };
  }
  const { name, email, password } = parsed.data;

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
  redirect("/calendar");
}

export async function login(prevState, formData) {
  const values = { email: formData.get("email") };

  const parsed = LoginSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors, values };
  }
  const { email, password } = parsed.data;

  await connectDB();
  const user = await User.findOne({ email }).select("+passwordHash");

  // Same message whether the email or the password is wrong, so nobody can
  // use this form to find out which emails have accounts.
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    return { message: "Wrong email or password.", values };
  }

  await createSession(user._id.toString());
  redirect("/calendar");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
