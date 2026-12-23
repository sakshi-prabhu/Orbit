"use client";
// One form for both /login and /signup (sign-up just has an extra Name field).
// It runs in the browser so it can show errors and a "please wait" state,
// but the real work happens in the server actions in src/app/actions/auth.js.
// children = the Google button, which the page passes in because it runs on the server.
import Link from "next/link";
import { useActionState } from "react";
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
        <Field label="Password" name="password" type="password"
          autoComplete={isSignup ? "new-password" : "current-password"} errors={errors.password} />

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
        <div className="text-2xl font-bold tracking-tight">
          <span className="text-indigo-600">●</span> Orbit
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

// A labelled input with its error messages underneath.
export function Field({ label, name, errors, ...inputProps }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">{label}</label>
      <input
        id={name}
        name={name}
        required
        className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700"
        {...inputProps}
      />
      {errors?.map((e) => (
        <p key={e} className="text-xs text-red-600">{e}</p>
      ))}
    </div>
  );
}
