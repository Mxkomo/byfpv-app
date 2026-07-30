import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { proxy } from "./proxy";

describe("proxy des routes de sélection Builder", () => {
  it("laisse la route native FC + ESC Stack atteindre l’App Router", () => {
    const response = proxy();

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("ne valide pas les catégories Builder avec le registre des composants unitaires", () => {
    const source = readFileSync(new URL("./proxy.ts", import.meta.url), "utf8");

    expect(source).not.toContain("PUBLIC_COMPONENT_ROUTE_SLUGS");
    expect(source).not.toContain("isBuilderComponentRouteSlug");
    expect(source).not.toContain("BUILDER_COMPONENT_ROUTE_SLUGS");
  });
});
