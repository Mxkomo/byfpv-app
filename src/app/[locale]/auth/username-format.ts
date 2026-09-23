export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;

// Même règle que la contrainte profiles_username_format (migration
// 20260924120000_harden_user_tables.sql) : lettres latines (accents
// compris), chiffres, "_", "-", "." — pas d'espaces ni d'alphabets non
// latins (usurpation par homoglyphes). La longueur est vérifiée à part
// pour afficher un message distinct.
const USERNAME_ALLOWED_CHARACTERS = /^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]+$/;

export type UsernameFormatError = "invalidLength" | "invalidCharacters";

/** `trimmed` doit déjà être débarrassé de ses espaces de début/fin. */
export function getUsernameFormatError(
  trimmed: string,
): UsernameFormatError | null {
  if (
    trimmed.length < USERNAME_MIN_LENGTH ||
    trimmed.length > USERNAME_MAX_LENGTH
  ) {
    return "invalidLength";
  }

  if (!USERNAME_ALLOWED_CHARACTERS.test(trimmed)) {
    return "invalidCharacters";
  }

  return null;
}
