import { describe, expect, it } from "vitest";
import { getUsernameFormatError } from "./username-format";

describe("getUsernameFormatError", () => {
  it.each(["pilote_42", "Jean-Luc.FPV", "Élodie", "ÇaVole", "abc", "a".repeat(30)])(
    "accepte %s",
    (username) => {
      expect(getUsernameFormatError(username)).toBeNull();
    },
  );

  it.each(["ab", "a".repeat(31), ""])("refuse la longueur de %j", (username) => {
    expect(getUsernameFormatError(username)).toBe("invalidLength");
  });

  it.each([
    "pilote fpv",
    "<script>",
    "pilote@fpv",
    "раураl", // homoglyphes cyrilliques
    "pilote🚁",
    "tab\tname",
  ])("refuse les caractères de %j", (username) => {
    expect(getUsernameFormatError(username)).toBe("invalidCharacters");
  });
});
