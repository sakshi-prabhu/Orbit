import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import GoogleSignIn from "@/components/auth/GoogleSignIn";

export const metadata = { title: "Sign up · Orbit" };

export default function SignupPage({ searchParams }) {
  return (
    <AuthForm mode="signup">
      <Suspense fallback={null}>
        <GoogleSignIn searchParams={searchParams} />
      </Suspense>
    </AuthForm>
  );
}
