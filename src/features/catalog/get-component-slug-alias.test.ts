import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createActiveComponentSlugAliasRedirectPath } from "./get-component-slug-alias";

describe("component slug alias routes", () => {
  it("redirects an old Motor alias to its canonical detail route", () => {
    expect(
      createActiveComponentSlugAliasRedirectPath({
        categorySlug: "motor",
        requestedSlug: "old-motor-slug",
        canonicalSlug: "iflight-xing2-2207-1750kv",
      }),
    ).toBe("/builder/components/motor/iflight-xing2-2207-1750kv");
  });

  it("does not redirect a canonical slug or an invalid category", () => {
    expect(
      createActiveComponentSlugAliasRedirectPath({
        categorySlug: "motor",
        requestedSlug: "iflight-xing2-2207-1750kv",
        canonicalSlug: "iflight-xing2-2207-1750kv",
      }),
    ).toBeNull();
    expect(
      createActiveComponentSlugAliasRedirectPath({
        categorySlug: "unknown",
        requestedSlug: "old",
        canonicalSlug: "new",
      }),
    ).toBeNull();
  });
});
