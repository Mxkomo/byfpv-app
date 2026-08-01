import { describe, expect, it } from "vitest";
import { parsePublicComponentSlugRepairCliArgs } from "./public-component-slug-repair-cli";

const base = [
  "--component-id", "component-1",
  "--provider-product-id", "product-1",
  "--publication-id", "publication-1",
  "--old-slug", "old-slug",
  "--new-slug", "new-slug",
  "--brand", "iFlight",
  "--model", "XING2 2207 1750KV",
  "--category", "motor",
  "--structured-source-revision", "4",
  "--reason", "slug-integrity-repair",
];

describe("public component slug repair CLI", () => {
  it("accepts an explicit dry-run", () => {
    expect(parsePublicComponentSlugRepairCliArgs([...base, "--dry-run"]))
      .toMatchObject({ dryRun: true, repair: { expectedCategory: "motor" } });
  });

  it("requires a hard confirmation for a local write", () => {
    expect(() =>
      parsePublicComponentSlugRepairCliArgs([...base, "--execute"]),
    ).toThrow("--confirm-local-write REPAIR-PUBLIC-COMPONENT-SLUG");

    expect(
      parsePublicComponentSlugRepairCliArgs([
        ...base,
        "--execute",
        "--confirm-local-write",
        "REPAIR-PUBLIC-COMPONENT-SLUG",
      ]).dryRun,
    ).toBe(false);
  });
});
