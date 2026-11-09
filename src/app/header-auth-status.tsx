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
  // Saved builds live in the browser without an account: always reachable.
  const myBuildsHref = getLocalizedPathname(locale, "/builder/saved");
  const displayName = profile ? (profile.username ?? t("connectedFallback")) : null;

  if (variant === "desktop") {
    return (
      <AccountMenu
        profile={displayName === null ? null : { displayName, email: profile?.email ?? null }}
        accountLabel={t("account")}
        myBuildsHref={myBuildsHref}
        myBuildsLabel={t("myBuilds")}
        authHref={authHref}
        loginLabel={t("login")}
        profileHref={profileHref}
        suggestHref={suggestHref}
        profileLabel={t("profile")}
        suggestLabel={t("suggestComponent")}
        logoutLabel={t("logout")}
      />
    );
  }

  // Mobile menu: the same account group as the desktop drop-down, laid out
  // flat under its own heading.
  return (
    <div role="group" aria-labelledby="byfpv-mobile-account-heading" className="flex flex-col gap-3">
      <p id="byfpv-mobile-account-heading" className="text-xs font-bold uppercase tracking-wide !text-[var(--byfpv-muted)]">
        {t("account")}
        {displayName !== null ? (
          <span className="ml-2 break-all normal-case tracking-normal font-medium">· {displayName}</span>
        ) : null}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Link href={myBuildsHref} className={MOBILE_LINK_CLASSNAME}>
          {t("myBuilds")}
        </Link>
        {displayName === null ? (
          <Link
            href={authHref}
            className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm"
          >
            {t("login")}
          </Link>
        ) : (
          <>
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
          </>
        )}
      </div>
    </div>
  );
}
