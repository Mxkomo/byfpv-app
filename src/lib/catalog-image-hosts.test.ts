import { describe, expect, it } from "vitest";
import { isAllowedCatalogImageUrl } from "./catalog-image-hosts";

describe("isAllowedCatalogImageUrl", () => {
  it("allows the CSP hosts over https only", () => {
    expect(isAllowedCatalogImageUrl("https://cdn.shopify.com/s/files/1/a.jpg")).toBe(true);
    expect(isAllowedCatalogImageUrl("https://ae01.alicdn.com/kf/a.jpg")).toBe(true);
    expect(isAllowedCatalogImageUrl("http://cdn.shopify.com/s/files/1/a.jpg")).toBe(false);
    expect(isAllowedCatalogImageUrl("https://alicdn.com/a.jpg")).toBe(false);
    expect(isAllowedCatalogImageUrl("https://newbeedrone.com/a.jpg")).toBe(false);
    expect(isAllowedCatalogImageUrl("not a url")).toBe(false);
  });
});
