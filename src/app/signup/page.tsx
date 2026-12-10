import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import AuthFormSkeleton from "@/components/auth/AuthFormSkeleton";
import SignupForm from "@/components/auth/SignupForm";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { getCurrentUser } from "@/server/current-user";

export const metadata: Metadata = {
  title: "Sign up · Pulse",
};

// Reads searchParams and the session, so it renders inside the boundary.
// Already signed in: go straight to where the sign-up would have led.
async function SignupContent({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const next = safeRedirectPath((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return <SignupForm next={next} />;
}

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  // The header is rendered by the root layout.
  return (
    <AuthCard
      title="Create your account"
      subtitle="Join Pulse to share what's on your mind."
    >
      <Suspense fallback={<AuthFormSkeleton fields={[false, true, true]} />}>
        <SignupContent searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
