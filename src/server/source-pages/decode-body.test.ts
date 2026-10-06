import { describe, expect, it } from "vitest";
import { decodeBody } from "./decode-body";

const latin1 = (text: string) => Uint8Array.from([...text].map((character) => character.charCodeAt(0)));

describe("decodeBody", () => {
  it("decodes a Latin-1 page with the charset of its Content-Type", () => {
    expect(decodeBody(latin1("<p>5.5 à 6.1 GHz</p>"), "text/html; charset=iso-8859-1")).toBe("<p>5.5 à 6.1 GHz</p>");
  });

  it("falls back to the <meta charset> when the header has none", () => {
    const page = latin1('<html><head><meta charset="iso-8859-1"></head><body>Disponibilité</body></html>');
    expect(decodeBody(page, "text/html")).toContain("Disponibilité");
  });

  it("reads UTF-8 by default and survives an unknown charset", () => {
    const utf8 = new TextEncoder().encode("5.5 à 6.1 GHz");
    expect(decodeBody(utf8, "text/html")).toBe("5.5 à 6.1 GHz");
    expect(decodeBody(utf8, "text/html; charset=x-unknown-42")).toBe("5.5 à 6.1 GHz");
  });
});
