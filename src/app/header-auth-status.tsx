import Link from "next/link";
import { getCurrentUserProfile } from "./auth/get-current-user-profile";
import { signOutAction } from "./auth/actions";

const DESKTOP_SIGN_OUT_BUTTON_CLASSNAME =
  "text-sm font-medium !text-[var(--byfpv-muted)] underline-offset-4 transition-colors hover:!text-[var(--byfpv-text)] hover:underline";
const MOBILE_SIGN_OUT_BUTTON_CLASSNAME =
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

  const displayName = profile.username ?? profile.email ?? "Connecté";

  if (variant === "desktop") {
    return (
      <div className="flex items-center gap-3">
        <span className="max-w-[160px] truncate text-sm !text-[var(--byfpv-muted)]">
          {displayName}
        </span>
        <Link href="/profile" className={DESKTOP_SIGN_OUT_BUTTON_CLASSNAME}>
          Mon profil
        </Link>
        <form action={signOutAction}>
          <button type="submit" className={DESKTOP_SIGN_OUT_BUTTON_CLASSNAME}>
            Se déconnecter
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="max-w-[180px] truncate text-sm !text-[var(--byfpv-muted)]">
        {displayName}
      </span>
      <Link href="/profile" className={MOBILE_SIGN_OUT_BUTTON_CLASSNAME}>
        Mon profil
      </Link>
      <form action={signOutAction}>
        <button type="submit" className={MOBILE_SIGN_OUT_BUTTON_CLASSNAME}>
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
