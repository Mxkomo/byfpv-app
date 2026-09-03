import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const proxy = readFileSync(
  new URL("../../../../../../proxy.ts", import.meta.url),
  "utf8",
);

describe("Builder component alias integration", () => {
  it("uses Next permanent redirects only after canonical detail resolution fails", () => {
    expect(page).toContain("Link, permanentRedirect");
    expect(page).toContain("resolveActiveComponentSlugAlias(category, slug)");
    expect(page).toContain("permanentRedirect({ href: redirectPath, locale })");
    expect(page).toContain("const getAliasRedirectPath = cache");
    expect(page).toContain("export async function generateMetadata");
    expect(page.indexOf("if (!detail)"))
      .toBeLessThan(page.indexOf("permanentRedirect({ href: redirectPath, locale })"));
  });

  it("intercepts aliases before streaming and returns an HTTP 308", () => {
    expect(proxy).toContain('rest.startsWith("/builder/components/")');
    expect(proxy).toContain("NextResponse.redirect(destination, 308)");
    expect(proxy).toContain("componentCategory.slug !== category");
  });
});
