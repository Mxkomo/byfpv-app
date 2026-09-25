import { describe, expect, it } from "vitest";
import {
  getPasswordPolicyErrorKey,
  getWeakPasswordErrorKey,
} from "./password-policy";

describe("getPasswordPolicyErrorKey", () => {
  it.each(["abcdef12", "Pilote2026", "motdepasse9", "1234567a"])("accepte %s", (password) => {
    expect(getPasswordPolicyErrorKey(password)).toBeNull();
  });

  it.each(["", "abc12", "abcde12"])("refuse %j (moins de 8 caractères)", (password) => {
    expect(getPasswordPolicyErrorKey(password)).toBe("passwordTooShort");
  });

  it.each(["abcdefgh", "12345678", "éééééééé"])(
    "refuse %j (sans lettre ou sans chiffre)",
    (password) => {
      expect(getPasswordPolicyErrorKey(password)).toBe("passwordNeedsLetterAndDigit");
    },
  );
});

describe("getWeakPasswordErrorKey", () => {
  it("traduit un refus de longueur (reasons)", () => {
    expect(
      getWeakPasswordErrorKey({
        code: "weak_password",
        message: "Password should be at least 8 characters.",
        reasons: ["length"],
      }),
    ).toBe("passwordTooShort");
  });

  it("traduit un refus de composition (reasons)", () => {
    expect(
      getWeakPasswordErrorKey({
        code: "weak_password",
        message:
          "Password should contain at least one character of each: abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ, 0123456789.",
        reasons: ["characters"],
      }),
    ).toBe("passwordNeedsLetterAndDigit");
  });

  it("traduit un mot de passe présent dans une fuite connue", () => {
    expect(
      getWeakPasswordErrorKey({ code: "weak_password", message: "Password is known to be weak and easy to guess, please choose a different one.", reasons: ["pwned"] }),
    ).toBe("passwordPwned");
  });

  it("reconnaît l'ancien message sans code", () => {
    expect(
      getWeakPasswordErrorKey({ message: "Password should be at least 6 characters" }),
    ).toBe("passwordTooShort");
  });

  it.each([
    null,
    { code: "invalid_credentials", message: "Invalid login credentials" },
    { code: "user_already_exists", message: "User already registered" },
  ])("ignore les autres erreurs (%#)", (error) => {
    expect(getWeakPasswordErrorKey(error)).toBeNull();
  });
});
