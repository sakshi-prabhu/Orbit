// Shown once, when someone uses Google with an email that already has a password
// account. Typing the Orbit password connects the two (why: lib/data/users.js).
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ConnectForm from "@/components/auth/ConnectForm";
import { decrypt } from "@/lib/auth/session";
import { CONNECT_COOKIE } from "@/lib/auth/google";

export const metadata = { title: "Connect Google · Orbit" };

export default function ConnectPage() {
  return (
    <Suspense fallback={null}>
      <Connect />
    </Suspense>
  );
}

async function Connect() {
  const cookieStore = await cookies();
  const profile = (await decrypt(cookieStore.get(CONNECT_COOKIE)?.value))?.connect;
  if (!profile) redirect("/login?error=google-expired");
  return <ConnectForm email={profile.email} />;
}
