import { describe, expect, it } from "vitest";
import { decodeEntities, htmlToText } from "./html-text";

describe("decodeEntities", () => {
  it("decodes accented letters of retailer pages (studiosport.fr, fpv24.com)", () => {
    expect(decodeEntities("Adapt&eacute;s pour les h&eacute;lices de 45mm")).toBe("Adaptés pour les hélices de 45mm");
    expect(decodeEntities("speziell f&uuml;r Micro-FPV-Drohnen, sto&szlig;d&auml;mpfende")).toBe("speziell für Micro-FPV-Drohnen, stoßdämpfende");
    expect(decodeEntities("3 × M1.4 (&Oslash; 6,6 mm Lochkreis)")).toBe("3 × M1.4 (Ø 6,6 mm Lochkreis)");
    expect(decodeEntities("&Agrave; partir de 49&euro; &ccedil;a")).toBe("À partir de 49€ ça");
  });

  it("leaves unknown entities as they are", () => {
    expect(decodeEntities("&notanentity; &xyz;")).toBe("&notanentity; &xyz;");
  });
});

describe("htmlToText", () => {
  it("keeps a table row as one line", () => {
    expect(htmlToText("<table><tr><td>Trou de montage</td><td>26 x 26 mm</td></tr></table>")).toBe("Trou de montage: 26 x 26 mm");
  });
});
