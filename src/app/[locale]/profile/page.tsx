import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { redirect } from "../../../i18n/navigation";
import { getCurrentUserProfile } from "../auth/get-current-user-profile";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = {
  title: "Mon profil — ByFPV",
  alternates: { canonical: "/profile" },
};

export default async function ProfilePage() {
  const profile = await getCurrentUserProfile();

  if (!profile) {
    const locale = await getLocale();
    redirect({ href: "/auth", locale });
    return;
  }

  return (
    <main className="byfpv-builder-page flex items-center justify-center px-6 py-12 sm:px-10">
      <section className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
            Mon profil
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            Modifie ton pseudo, ton style de vol et ton pays.
          </p>
        </div>

        <ProfileForm
          userId={profile.id}
          initialUsername={profile.username ?? ""}
          initialFlyingStyle={profile.flyingStyle ?? ""}
          initialCountryCode={profile.countryCode ?? "FR"}
        />
      </section>
    </main>
  );
}
