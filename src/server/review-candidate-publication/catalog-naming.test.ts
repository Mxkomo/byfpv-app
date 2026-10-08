import { describe, expect, it } from "vitest";
import { finishBrand, finishModel } from "./catalog-naming";

describe("catalog name finishing", () => {
  it("gives the brand its own name", () => {
    expect(finishBrand("Flyfish")).toBe("Flyfish RC");
    expect(finishBrand("TrueRC")).toBe("TrueRC");
  });

  it("takes the most frequent casing of the brand's other names, also for a family word plus a digit", () => {
    const rushfpv = ["Cherry MMCX-JW MMCX RHCP", "Cherry MMCX-JW MMCX LHCP", "CHERRY RP-SMA LHCP", "Cherry II MMCX", "CHERRY2 Y-Type 5.8G MMCX RHCP", "CHERRY2 Y-Type 5.8G U.FL RHCP"];
    expect(finishModel("CHERRY RP-SMA LHCP", rushfpv)).toBe("Cherry RP-SMA LHCP");
    expect(finishModel("CHERRY2 Y-Type 5.8G MMCX LHCP", rushfpv)).toBe("Cherry2 Y-Type 5.8G MMCX LHCP");
    expect(finishModel("TRIUMPH PRO MMCX LHCP", ["Airscrew 5.8GHz MMCX RHCP"])).toBe("TRIUMPH PRO MMCX LHCP");
  });

  it("writes angles and GHz one way", () => {
    expect(finishModel("Blaze 5.8 Singularity 90 Deg Long MMCX LHCP", [])).toBe("Blaze 5.8 Singularity 90° Long MMCX LHCP");
    expect(finishModel("Peano 5.8Ghz 90 Degree MMCX RHCP", [])).toBe("Peano 5.8GHz 90° MMCX RHCP");
  });
});
