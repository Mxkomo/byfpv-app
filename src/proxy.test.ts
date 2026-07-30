import { describe, expect, it } from "vitest";
import { proxy } from "./proxy";

describe("proxy des routes de sélection Builder", () => {
  it("laisse la route native FC + ESC Stack atteindre l’App Router", () => {
    const response = proxy();

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
