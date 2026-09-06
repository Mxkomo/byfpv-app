"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  getLanguageSwitchPathname,
  parseInternalPathname,
} from "../i18n/pathnames";
import { routing } from "../i18n/routing";

/** next-intl's own locale cookie. It negotiates the locale server-side, so
 * navigating to the unprefixed French URL while it still says "en" answers
 * with a 307 back to /en — switching language has to rewrite it, not just
 * follow a link. */
const LOCALE_COOKIE_NAME = "NEXT_LOCALE";
const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export async function changeLanguageAction(formData: FormData) {
  const requestedLocale = formData.get("locale");
  const locale = hasLocale(routing.locales, requestedLocale)
    ? requestedLocale
    : routing.defaultLocale;
  // Only the *current* pathname crosses the wire; the destination is
  // recomputed here from a sanitized value, so a tampered field can't turn
  // this into an open redirect.
  const currentPathname = parseInternalPathname(formData.get("pathname"));
  const cookieStore = await cookies();

  cookieStore.set(LOCALE_COOKIE_NAME, locale, {
    path: "/",
    sameSite: "lax",
    maxAge: LOCALE_COOKIE_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  });

  redirect(getLanguageSwitchPathname(currentPathname, locale));
}
