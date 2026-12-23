"use client";
// Asks for the Orbit password once, to connect Google to an existing account.
import Link from "next/link";
import { useActionState } from "react";
import { connectGoogle } from "@/app/actions/auth";
import { AuthCard, Field, SubmitButton } from "./AuthForm";

export default function ConnectForm({ email }) {
  const [state, action, pending] = useActionState(connectGoogle, undefined);
  return (
    <AuthCard subtitle="Connect Google to your account">
      <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
        <span className="font-medium text-zinc-900 dark:text-zinc-100">{email}</span> already has an
        Orbit account. Enter its Orbit password once to connect Google. After that, both ways work.
      </p>
      <form action={action} className="flex flex-col gap-4">
        <Field label="Orbit password" name="password" type="password"
          autoComplete="current-password" errors={state?.errors?.password} />
        <SubmitButton pending={pending}>Connect and log in</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-indigo-600 hover:underline">Back to log in</Link>
      </p>
    </AuthCard>
  );
}
