// Règles de mot de passe alignées sur Supabase Auth (Authentication >
// Providers > Email > Password requirements) : 8 caractères minimum, avec
// au moins une lettre et un chiffre ("Letters and digits"). Vérifiées côté
// client à l'inscription et à la réinitialisation pour afficher un message
// clair avant l'appel ; Supabase reste l'autorité (voir
// getWeakPasswordErrorKey pour sa réponse). Jamais appliquées à la
// connexion : un compte créé avant le durcissement doit pouvoir se
// connecter avec son ancien mot de passe.

export const PASSWORD_MIN_LENGTH = 8;

// Même jeu de caractères que Supabase pour "Letters and digits" (ASCII).
const LETTER = /[A-Za-z]/;
const DIGIT = /[0-9]/;

export type PasswordPolicyErrorKey =
  | "passwordTooShort"
  | "passwordNeedsLetterAndDigit"
  | "passwordPwned";

export function getPasswordPolicyErrorKey(
  password: string,
): PasswordPolicyErrorKey | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return "passwordTooShort";
  }

  if (!LETTER.test(password) || !DIGIT.test(password)) {
    return "passwordNeedsLetterAndDigit";
  }

  return null;
}

type SupabaseAuthErrorLike = {
  code?: string;
  message?: string;
  reasons?: readonly string[];
};

/**
 * Traduit le refus "mot de passe trop faible" de Supabase Auth
 * (AuthWeakPasswordError : code "weak_password", reasons "length" /
 * "characters" / "pwned") en clé de message ; null pour toute autre
 * erreur. Se replie sur le texte anglais de Supabase si le code manque
 * (anciennes versions de GoTrue).
 */
export function getWeakPasswordErrorKey(
  error: SupabaseAuthErrorLike | null | undefined,
): PasswordPolicyErrorKey | null {
  if (!error) return null;

  const message = error.message?.toLowerCase() ?? "";
  const reasons = error.reasons ?? [];
  const isWeakPassword =
    error.code === "weak_password" ||
    message.includes("password should be at least") ||
    message.includes("password should contain");

  if (!isWeakPassword) return null;

  if (reasons.includes("length") || message.includes("password should be at least")) {
    return "passwordTooShort";
  }

  if (reasons.includes("characters") || message.includes("password should contain")) {
    return "passwordNeedsLetterAndDigit";
  }

  if (reasons.includes("pwned") || message.includes("pwned") || message.includes("leaked")) {
    return "passwordPwned";
  }

  return "passwordNeedsLetterAndDigit";
}
