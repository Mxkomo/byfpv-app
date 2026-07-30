import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({ canonicalAction: vi.fn() }));

vi.mock(
  "./provider-product-fc-esc-stack-canonical-publication-action",
  () => ({
    publishProviderProductFcEscStackCanonicalAction: mocks.canonicalAction,
  }),
);

import { publishProviderProductFcEscStackAction } from "./provider-product-fc-esc-stack-publication-action";

describe("legacy FC ESC stack publication entry point", () => {
  it("is only a compatibility alias to the secured canonical action", async () => {
    const preview = Object.freeze({
      ok: true as const,
      kind: "validated-preview" as const,
      providerProductId: "provider-stack-1",
      extractionId: "extraction-1",
      structuredSourceRevision: 2,
      slug: "byfpv-stack",
    });
    const formData = new FormData();
    mocks.canonicalAction.mockResolvedValue({ ok: false, code: "invalid-input" });

    await publishProviderProductFcEscStackAction(preview, formData);

    expect(mocks.canonicalAction).toHaveBeenCalledExactlyOnceWith(
      preview,
      formData,
    );
  });

  it("contains no technical FormData parser or direct lifecycle call", () => {
    const source = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/server/provider-product-review/provider-product-fc-esc-stack-publication-action.ts",
      ),
      "utf8",
    );

    expect(source).not.toContain(
      "parseProviderProductFcEscStackPublicationActionInput",
    );
    expect(source).not.toContain("executePublication");
    expect(source).toContain(
      "publishProviderProductFcEscStackCanonicalAction",
    );
  });
});
