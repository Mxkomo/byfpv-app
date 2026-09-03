import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getLocalizedPathname } from "../i18n/pathnames";
import { getCurrentUserProfile } from "./[locale]/auth/get-current-user-profile";
import { signOutAction } from "./[locale]/auth/actions";
import { AccountMenu } from "./account-menu";

const MOBILE_LINK_CLASSNAME =
  "rounded-[8px] border border-white/30 px-3 py-2 text-sm font-medium !text-white transition-colors hover:border-white/70";

export async function HeaderAuthStatus({
  variant = "desktop",
  locale,
}: {
  variant?: "desktop" | "mobile";
  locale: string;
}) {
  const profile = await getCurrentUserProfile();
  const t = await getTranslations("AccountMenu");
  const authHref = getLocalizedPathname(locale, "/auth");
  const profileHref = getLocalizedPathname(locale, "/profile");
  const suggestHref = getLocalizedPathname(locale, "/suggest");

  if (!profile) {
    return (
      <Link
        href={authHref}
        className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm"
      >
        {t("login")}
      </Link>
    );
  }

  const displayName = profile.username ?? t("connectedFallback");

  if (variant === "desktop") {
    return (
      <AccountMenu
        displayName={displayName}
        email={profile.email}
        profileHref={profileHref}
        suggestHref={suggestHref}
        profileLabel={t("profile")}
        suggestLabel={t("suggestComponent")}
        logoutLabel={t("logout")}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="max-w-[180px] truncate text-sm !text-[var(--byfpv-muted)]">
        {displayName}
      </span>
      <Link href={profileHref} className={MOBILE_LINK_CLASSNAME}>
        {t("profile")}
      </Link>
      <Link href={suggestHref} className={MOBILE_LINK_CLASSNAME}>
        {t("suggestComponent")}
      </Link>
      <form action={signOutAction}>
        <button type="submit" className={MOBILE_LINK_CLASSNAME}>
          {t("logout")}
        </button>
      </form>
    </div>
  );
}
