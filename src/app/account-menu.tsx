"use client";

import Link from "next/link";
import { signOutAction } from "./[locale]/auth/actions";
import { HeaderDisclosure } from "./header-disclosure";

const USERNAME_TRUNCATE_LENGTH = 12;

const ITEM_CLASSNAME =
  "block rounded-[8px] px-3 py-2 text-sm font-medium !text-[var(--byfpv-text)] transition-colors hover:bg-[#333333] focus-visible:bg-[#333333] focus-visible:outline-none";

function truncateDisplayName(value: string) {
  if (value.length <= USERNAME_TRUNCATE_LENGTH) {
    return value;
  }

  return `${value.slice(0, USERNAME_TRUNCATE_LENGTH)}...`;
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="2" />
      <path
        d="M4.5 19.5c1.5-3.5 4.5-5.25 7.5-5.25s6 1.75 7.5 5.25"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export type AccountMenuProfile = { displayName: string; email: string | null };

/** The header's account drop-down, signed in or not: "My builds" works
 * without an account (builds are kept in the browser), so it is always
 * there; signed out, the menu adds "Sign in", signed in, the profile links
 * and "Sign out". */
export function AccountMenu({
  profile,
  accountLabel,
  myBuildsHref,
  myBuildsLabel,
  authHref,
  loginLabel,
  profileHref,
  suggestHref,
  profileLabel,
  suggestLabel,
  logoutLabel,
}: {
  profile: AccountMenuProfile | null;
  accountLabel: string;
  myBuildsHref: string;
  myBuildsLabel: string;
  authHref: string;
  loginLabel: string;
  profileHref: string;
  suggestHref: string;
  profileLabel: string;
  suggestLabel: string;
  logoutLabel: string;
}) {
  const visibleName = profile ? truncateDisplayName(profile.displayName) : accountLabel;

  return (
    <HeaderDisclosure
      buttonContent={
        <>
          <UserIcon />
          {/* Signed in, the button shows the username: still say it's the account.
              Icon-only from lg to xl, where the header row is tightest. */}
          {profile ? <span className="sr-only">{accountLabel}, </span> : null}
          <span data-account-name className="sr-only whitespace-nowrap xl:not-sr-only">
            {visibleName}
          </span>
        </>
      }
      buttonClassName="flex items-center gap-2 rounded-[10px] border border-[var(--byfpv-border)] px-3 py-2 text-sm font-medium !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)]"
      panelClassName="absolute right-0 top-full z-30 mt-2 w-64 rounded-[12px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-2 shadow-lg shadow-black/40"
    >
      {profile ? (
        <div className="px-3 py-2">
          <p className="truncate text-sm font-semibold !text-[var(--byfpv-text)]">{profile.displayName}</p>
          {profile.email ? (
            <p className="truncate text-xs !text-[var(--byfpv-muted)]">{profile.email}</p>
          ) : null}
        </div>
      ) : null}

      <Link href={myBuildsHref} className={ITEM_CLASSNAME}>
        {myBuildsLabel}
      </Link>

      {profile ? (
        <>
          <Link href={profileHref} className={ITEM_CLASSNAME}>
            {profileLabel}
          </Link>
          <Link href={suggestHref} className={ITEM_CLASSNAME}>
            {suggestLabel}
          </Link>

          <div className="my-1 border-t border-[var(--byfpv-border)]" />

          <form action={signOutAction}>
            <button
              type="submit"
              className="block w-full rounded-[8px] px-3 py-2 text-left text-sm font-medium !text-[#ef4444] transition-colors hover:bg-[#333333] focus-visible:bg-[#333333] focus-visible:outline-none"
            >
              {logoutLabel}
            </button>
          </form>
        </>
      ) : (
        <>
          <div className="my-1 border-t border-[var(--byfpv-border)]" />
          <Link
            href={authHref}
            className="byfpv-accent-button mt-1 flex min-h-9 items-center justify-center px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-text)]"
          >
            {loginLabel}
          </Link>
        </>
      )}
    </HeaderDisclosure>
  );
}
