"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "./[locale]/auth/actions";

const USERNAME_TRUNCATE_LENGTH = 12;

function truncateDisplayName(value: string) {
  if (value.length <= USERNAME_TRUNCATE_LENGTH) {
    return value;
  }

  return `${value.slice(0, USERNAME_TRUNCATE_LENGTH)}...`;
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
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

export function AccountMenu({
  displayName,
  email,
  profileHref,
  suggestHref,
  profileLabel,
  suggestLabel,
  logoutLabel,
}: {
  displayName: string;
  email: string | null;
  profileHref: string;
  suggestHref: string;
  profileLabel: string;
  suggestLabel: string;
  logoutLabel: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="true"
        onClick={() => setIsOpen((open) => !open)}
        className="flex items-center gap-2 rounded-[10px] border border-[var(--byfpv-border)] px-3 py-2 text-sm font-medium !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)]"
      >
        <UserIcon />
        <span>{truncateDisplayName(displayName)}</span>
      </button>

      {isOpen ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-64 rounded-[12px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-2 shadow-lg shadow-black/40"
        >
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold !text-[var(--byfpv-text)]">
              {displayName}
            </p>
            {email ? (
              <p className="truncate text-xs !text-[var(--byfpv-muted)]">
                {email}
              </p>
            ) : null}
          </div>

          <Link
            href={profileHref}
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="block rounded-[8px] px-3 py-2 text-sm font-medium !text-[var(--byfpv-text)] transition-colors hover:bg-[#333333]"
          >
            {profileLabel}
          </Link>

          <Link
            href={suggestHref}
            role="menuitem"
            onClick={() => setIsOpen(false)}
            className="block rounded-[8px] px-3 py-2 text-sm font-medium !text-[var(--byfpv-text)] transition-colors hover:bg-[#333333]"
          >
            {suggestLabel}
          </Link>

          <div className="my-1 border-t border-[var(--byfpv-border)]" />

          <form action={signOutAction}>
            <button
              type="submit"
              role="menuitem"
              className="block w-full rounded-[8px] px-3 py-2 text-left text-sm font-medium !text-[#ef4444] transition-colors hover:bg-[#333333]"
            >
              {logoutLabel}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
