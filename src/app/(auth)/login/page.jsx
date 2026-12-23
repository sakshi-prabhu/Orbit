import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import GoogleSignIn from "@/components/auth/GoogleSignIn";

export const metadata = { title: "Log in · Orbit" };

export default function LoginPage({ searchParams }) {
  return (
    <AuthForm mode="login">
      <Suspense fallback={null}>
        <GoogleSignIn searchParams={searchParams} />
      </Suspense>
    </AuthForm>
  );
}
