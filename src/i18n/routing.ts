import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  // fr stays unprefixed at the root (byfpv.app/builder); en is served under
  // /en (byfpv.app/en/builder).
  localePrefix: "as-needed",
});
