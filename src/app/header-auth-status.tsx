import Link from "next/link";
import { getCurrentUserProfile } from "./[locale]/auth/get-current-user-profile";
import { signOutAction } from "./[locale]/auth/actions";
import { AccountMenu } from "./account-menu";

const MOBILE_LINK_CLASSNAME =
  "rounded-[8px] border border-white/30 px-3 py-2 text-sm font-medium !text-white transition-colors hover:border-white/70";

export async function HeaderAuthStatus({
  variant = "desktop",
}: {
  variant?: "desktop" | "mobile";
}) {
  const profile = await getCurrentUserProfile();

  if (!profile) {
    return (
      <Link
        href="/auth"
        className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm"
      >
        Se connecter
      </Link>
    );
  }

  const displayName = profile.username ?? "Connecté";

  if (variant === "desktop") {
    return <AccountMenu displayName={displayName} email={profile.email} />;
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="max-w-[180px] truncate text-sm !text-[var(--byfpv-muted)]">
        {displayName}
      </span>
      <Link href="/profile" className={MOBILE_LINK_CLASSNAME}>
        Mon profil
      </Link>
      <Link href="/suggest" className={MOBILE_LINK_CLASSNAME}>
        Proposer un composant
      </Link>
      <form action={signOutAction}>
        <button type="submit" className={MOBILE_LINK_CLASSNAME}>
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
