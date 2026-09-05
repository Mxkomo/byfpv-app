import { createTranslator } from "next-intl";
import messagesFr from "../../../messages/fr.json";
import messagesEn from "../../../messages/en.json";
import type { CompatTranslator } from "./resolve-compatibility-message";

/** Real next-intl translators bound to the actual message catalogs, for
 * tests that exercise resolveCompatibilityMessage/getSelectionPageState
 * without mocking next-intl — asserts against the real French/English text
 * instead of the engine's internal codes. */
export const testFrenchCompatTranslator = createTranslator({
  locale: "fr",
  messages: messagesFr,
}) as CompatTranslator;

export const testEnglishCompatTranslator = createTranslator({
  locale: "en",
  messages: messagesEn,
}) as CompatTranslator;
