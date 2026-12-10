import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import AuthFormSkeleton from "@/components/auth/AuthFormSkeleton";
import LoginForm from "@/components/auth/LoginForm";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { getCurrentUser } from "@/server/current-user";

export const metadata: Metadata = {
  title: "Log in · Pulse",
};

// Reads searchParams and the session, so it renders inside the boundary.
// Already signed in: go straight to where the login would have led.
async function LoginContent({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const next = safeRedirectPath((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return <LoginForm next={next} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  // The header is rendered by the root layout.
  return (
    <AuthCard
      title="Log in to Pulse"
      subtitle="Welcome back. See what's happening and join in."
    >
      <Suspense fallback={<AuthFormSkeleton fields={[false, false]} />}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
