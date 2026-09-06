/** Language names stay in their own language (the usual convention for a
 * language switcher), so they need no translation of their own — only the
 * surrounding label and aria-label come from the message catalog. Shared by
 * the server layout (for the trigger's aria-label) and the client selector
 * (for the option list). */
const LANGUAGE_NAMES: Record<string, string> = {
  fr: "Français",
  en: "English",
};

export function getLanguageName(locale: string) {
  return LANGUAGE_NAMES[locale] ?? locale.toUpperCase();
}
