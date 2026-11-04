import { describe, expect, it } from "vitest";
import { sourceDomainExclusion } from "./source-domain-policy";

describe("sourceDomainExclusion", () => {
  it("excludes a listed domain and its subdomains", () => {
    expect(sourceDomainExclusion("https://betafpv.com/products/air65-ii-frame")?.reason).toBe("terms-prohibit");
    expect(sourceDomainExclusion("https://www.dji.com/fr/o4-air-unit")?.domain).toBe("dji.com");
    expect(sourceDomainExclusion("https://store.dji.com/product/x")?.domain).toBe("dji.com");
    expect(sourceDomainExclusion("https://www.getfpv.com/x.html")?.reason).toBe("robot-refused");
  });

  it("does not match a different domain that merely ends with the same letters", () => {
    expect(sourceDomainExclusion("https://notbetafpv.com/products/x")).toBeNull();
    expect(sourceDomainExclusion("https://betafpv.com.example.org/x")).toBeNull();
  });

  it("leaves the audited domains with no clause, and invalid URLs, alone", () => {
    expect(sourceDomainExclusion("https://www.happymodel.cn/index.php/2024/01/01/x/")).toBeNull();
    expect(sourceDomainExclusion("https://www.studiosport.fr/x.html")).toBeNull();
    expect(sourceDomainExclusion("not a url")).toBeNull();
  });
});
