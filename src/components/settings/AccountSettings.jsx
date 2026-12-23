"use client";
// The account cards on the Settings page: profile, password and deleting the account.
// The checks that matter are in the server actions (src/app/actions/account.js).
import { useActionState, useState } from "react";
import { changeName, changePassword, deleteAccount } from "@/app/actions/account";
import { Field, NewPasswordFields, SubmitButton } from "@/components/auth/AuthForm";

export function ProfileCard({ account }) {
  const [state, action, pending] = useActionState(changeName, undefined);
  const ways = [account.hasPassword && "email and password", account.hasGoogle && "Google"].filter(Boolean);
  return (
    <Card title="Profile">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-zinc-500">Email</dt>
        <dd className="break-words">{account.email}</dd>
        <dt className="text-zinc-500">You log in with</dt>
        <dd>{ways.join(", or ")}</dd>
      </dl>
      <form action={action} className="flex flex-col items-start gap-3">
        <div className="w-full">
          {/* key: after saving, the box starts from the new name. */}
          <Field key={account.name} label="Name" name="name" id="profile-name" autoComplete="name" maxLength={100}
            defaultValue={account.name} errors={state?.errors?.name} />
        </div>
        <SubmitButton pending={pending}>Save name</SubmitButton>
        {state?.ok && !pending && <Saved>Name saved.</Saved>}
      </form>
    </Card>
  );
}

export function PasswordCard({ hasPassword }) {
  const [state, action, pending] = useActionState(changePassword, undefined);
  const errors = state?.errors ?? {};
  return (
    <Card title={hasPassword ? "Change password" : "Add a password"}>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {hasPassword
          ? "Your other devices will be logged out."
          : "You log in with Google. With a password you can also log in with your email. Your other devices will be logged out."}
      </p>
      <form action={action} className="flex flex-col gap-4">
        {hasPassword && (
          <Field label="Current password" name="currentPassword" id="change-current" type="password"
            autoComplete="current-password" errors={errors.currentPassword} />
        )}
        {/* key: empties both boxes once the new password is saved. */}
        <NewPasswordFields key={state?.savedAt} label="New password" errors={errors} />
        {state?.signInAgain && <SignInAgain />}
        <div className="flex flex-col items-start gap-3">
          <SubmitButton pending={pending}>{hasPassword ? "Change password" : "Add password"}</SubmitButton>
          {state?.ok && !pending && <Saved>Password saved.</Saved>}
        </div>
      </form>
    </Card>
  );
}

export function DeleteCard({ hasPassword }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(deleteAccount, undefined);
  return (
    <Card title="Delete account">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Deletes your account and everything in it: tasks, events, reminders, notes and habits. This can&apos;t be undone.
      </p>
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="w-fit rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
        >
          Delete my account
        </button>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          {hasPassword ? (
            <Field label="Enter your password to confirm" name="currentPassword" id="delete-current" type="password"
              autoComplete="current-password" autoFocus errors={state?.errors?.currentPassword} />
          ) : (
            <p className="text-sm font-medium">Delete everything now?</p>
          )}
          {state?.signInAgain && <SignInAgain />}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Delete forever"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Keep my account
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

// For accounts that only use Google, when the last login was a while ago.
// A plain link, not <Link>: it goes to an API route that leaves for Google.
function SignInAgain() {
  return (
    <p role="alert" className="text-sm text-red-600">
      To check it&apos;s you, <a href="/api/auth/google?to=settings" className="font-medium underline">sign in with Google again</a>.
      Then come back here and do this within 10 minutes.
    </p>
  );
}

function Saved({ children }) {
  return <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{children}</p>;
}

function Card({ title, children }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <h2 className="font-medium">{title}</h2>
      {children}
    </section>
  );
}
