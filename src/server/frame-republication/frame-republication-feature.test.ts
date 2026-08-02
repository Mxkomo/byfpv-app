import { describe, expect, it } from "vitest";
import { vi } from "vitest";
import { readFileSync } from "node:fs";

vi.mock("server-only", () => ({}));
import {
  assertFrameRepublicationUiEnabled,
  isFrameRepublicationUiEnabled,
} from "./frame-republication-feature";

describe("frame republication feature flag", () => {
  it("is disabled by default", () => {
    expect(isFrameRepublicationUiEnabled({})).toBe(false);
    expect(() => assertFrameRepublicationUiEnabled({})).toThrow(
      "Republication fournisseur désactivée.",
    );
  });

  it("requires the exact enabled value", () => {
    expect(isFrameRepublicationUiEnabled({ PROVIDER_PRODUCT_REPUBLICATION_UI_ENABLED: "1" })).toBe(true);
    expect(isFrameRepublicationUiEnabled({ PROVIDER_PRODUCT_REPUBLICATION_UI_ENABLED: "true" })).toBe(false);
  });

  it("documents the disabled default", () => {
    expect(readFileSync(".env.example", "utf8")).toContain(
      "PROVIDER_PRODUCT_REPUBLICATION_UI_ENABLED=0",
    );
  });
});
