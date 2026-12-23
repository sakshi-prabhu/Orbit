// Rules for the sign-up and login forms, written with Zod.
// The server checks every form against these before touching the database,
// because anything sent from a browser can be faked.
import * as z from "zod";

// These two are also used on their own by the Settings page.
export const NameSchema = z
  .string()
  .trim()
  .min(2, { error: "Name must be at least 2 characters." })
  .max(100, { error: "At most 100 characters." });

export const NewPasswordSchema = z
  .string()
  .min(8, { error: "At least 8 characters." })
  .max(72, { error: "At most 72 characters." }) // bcrypt ignores anything past 72 bytes
  .regex(/[a-zA-Z]/, { error: "At least one letter." })
  .regex(/[0-9]/, { error: "At least one number." });

export const SignupSchema = z.object({
  name: NameSchema,
  email: z.email({ error: "Please enter a valid email." }).trim().toLowerCase(),
  password: NewPasswordSchema,
});

export const LoginSchema = z.object({
  email: z.email({ error: "Please enter a valid email." }).trim().toLowerCase(),
  password: z.string().min(1, { error: "Please enter your password." }),
});
