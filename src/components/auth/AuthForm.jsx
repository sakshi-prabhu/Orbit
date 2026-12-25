"use client";
// One form for both /login and /signup (sign-up just has an extra Name field).
// It runs in the browser so it can show errors and a "please wait" state,
// but the real work happens in the server actions in src/app/actions/auth.js.
// children = the Google button, which the page passes in because it runs on the server.
import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { login, signup } from "@/app/actions/auth";

export default function AuthForm({ mode, children }) {
  const isSignup = mode === "signup";
  // state   = whatever the action last returned (errors, typed values)
  // action  = what we give to <form action={...}>
  // pending = true while the server is working
  const [state, action, pending] = useActionState(isSignup ? signup : login, undefined);
  const errors = state?.errors ?? {};

  return (
    <AuthCard subtitle={isSignup ? "Create your account" : "Welcome back"}>
      {children}

      <form action={action} className="flex flex-col gap-4">
        {isSignup && (
          <Field label="Name" name="name" autoComplete="name"
            defaultValue={state?.values?.name} errors={errors.name} />
        )}
        <Field label="Email" name="email" type="email" autoComplete="email"
          defaultValue={state?.values?.email} errors={errors.email} />
        {isSignup ? (
          <NewPasswordFields errors={errors} />
        ) : (
          <Field label="Password" name="password" type="password" autoComplete="current-password" errors={errors.password} />
        )}

        {state?.message && <p className="text-sm text-red-600">{state.message}</p>}

        <SubmitButton pending={pending}>{isSignup ? "Sign up" : "Log in"}</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-zinc-500">
        {isSignup ? "Already have an account? " : "New to Orbit? "}
        <Link href={isSignup ? "/login" : "/signup"} className="font-medium text-indigo-600 hover:underline">
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </AuthCard>
  );
}

// The white box with the Orbit name on top. Also used by ConnectForm.
export function AuthCard({ subtitle, children }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-6 text-center">
        <div className="flex items-center justify-center gap-2 text-2xl font-bold tracking-tight">
          <Image src="/icon.svg" alt="" width={32} height={32} priority unoptimized />
          Orbit
        </div>
        <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

export function SubmitButton({ pending, children }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}

// Choosing a password: typed twice, to catch a typing mistake.
// What was typed is kept in state, so it's still there after the server reports an error.
export function NewPasswordFields({ label = "Password", errors }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [leftConfirm, setLeftConfirm] = useState(false);

  // While the second one is being typed, only complain once it can't match any more.
  const different = confirm !== "" && confirm !== password && (leftConfirm || !password.startsWith(confirm));
  const matches = confirm !== "" && confirm === password;

  return (
    <>
      <Field label={label} name="password" type="password" autoComplete="new-password"
        value={password} onChange={(e) => setPassword(e.target.value)} errors={errors.password} />
      <div className="flex flex-col gap-1">
        <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password"
          value={confirm} onChange={(e) => setConfirm(e.target.value)}
          onFocus={() => setLeftConfirm(false)} onBlur={() => setLeftConfirm(true)}
          errors={different ? ["The passwords don't match."] : confirm === "" ? errors.confirmPassword : undefined} />
        {matches && <p className="text-xs text-emerald-600 dark:text-emerald-400">The passwords match.</p>}
      </div>
    </>
  );
}

// A labelled input with its error messages underneath.
// Password fields get an eye button that shows what was typed.
export function Field({ label, name, id = name, errors, type, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const EyeIcon = visible ? EyeOff : Eye;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={isPassword && visible ? "text" : type}
          required
          className={`w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 ${isPassword ? "pr-11" : ""}`}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            <EyeIcon size={18} aria-hidden />
          </button>
        )}
      </div>
      {errors?.map((e) => (
        <p key={e} className="text-xs text-red-600">{e}</p>
      ))}
    </div>
  );
}
