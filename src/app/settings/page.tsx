import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ColumnLayout from "@/components/layout/ColumnLayout";
import ProfileForm from "@/components/settings/ProfileForm";
import SettingsSkeleton from "@/components/settings/SettingsSkeleton";
import { requireCurrentUser } from "@/server/current-user";
import page from "@/components/ui/PageCard.module.css";
import section from "@/components/settings/SettingsSection.module.css";

export const metadata: Metadata = {
  title: "Settings · Pulse",
};

// Read the session (request data), so they render per request inside the
// Suspense boundaries; signed out, they redirect to log in.

async function BackToProfile() {
  const user = await requireCurrentUser("/settings");
  return (
    <Link href={`/u/${user.handle}`} className={page.back} aria-label="Back to your profile">
      <ArrowLeft size={20} aria-hidden="true" />
    </Link>
  );
}

async function ProfileSettings() {
  const user = await requireCurrentUser("/settings");
  return (
    <section className={section.section} aria-labelledby="settings-profile">
      <h2 id="settings-profile" className={section.heading}>
        Profile
      </h2>
      <p className={section.subtitle}>This is how people see you on Pulse.</p>
      <ProfileForm handle={user.handle} name={user.name} bio={user.bio} />
    </section>
  );
}

export default function SettingsPage() {
  // The header is rendered by the root layout; the title is static, so it's
  // part of the prerendered shell.
  return (
    <ColumnLayout>
      <div className={page.card}>
        <div className={page.bar}>
          <Suspense
            fallback={
              <span className={page.back} aria-hidden="true">
                <ArrowLeft size={20} />
              </span>
            }
          >
            <BackToProfile />
          </Suspense>
          <h1 className={page.title}>Settings</h1>
        </div>
        <Suspense fallback={<SettingsSkeleton />}>
          <ProfileSettings />
        </Suspense>
      </div>
    </ColumnLayout>
  );
}
