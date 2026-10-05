import { describe, expect, it } from "vitest";
import { consolidateField, publishable, type SourceValue } from "./consolidation";

function source(url: string, value: unknown, quoteLine: string | null = null, brand = "SpeedyBee"): SourceValue {
  return { sourceId: url, url, brand, value, quoteLine };
}

describe("consolidateField", () => {
  it("is missing without any accepted value", () => {
    expect(consolidateField([source("https://pyrodrone.com/p", null)])).toEqual({ status: "missing", value: null });
  });

  it("is a conflict when two accepted values differ", () => {
    expect(
      consolidateField([source("https://pyrodrone.com/p", 5), source("https://www.racedayquads.com/p", 5.1)]),
    ).toMatchObject({ status: "conflict" });
  });

  it("is proved by the manufacturer's own domain", () => {
    expect(
      consolidateField([source("https://www.speedybee.com/p", 226, "Wheelbase 226mm")]),
    ).toEqual({ status: "proved-manufacturer", value: 226 });
  });

  it("needs two independent retailer sources", () => {
    expect(
      consolidateField([
        source("https://pyrodrone.com/p", 226, "Wheelbase 226mm"),
        source("https://www.racedayquads.com/p", 226, "Wheelbase: 226mm"),
      ]),
    ).toEqual({ status: "proved-2-sources", value: 226 });
  });

  it("counts two copies of the same quoted line as one source", () => {
    expect(
      consolidateField([
        source("https://pyrodrone.com/p", 500, "with 3.1-13V voltage input and 500mw power output", "Walksnail"),
        source("https://newbeedrone.com/p", 500, "With 3.1-13V voltage input and 500mW power output", "Walksnail"),
      ]),
    ).toEqual({ status: "proved-1", value: 500 });
  });

  it("applies the two publication policies", () => {
    expect(publishable("proved-manufacturer", "manufacturer-or-2")).toBe(true);
    expect(publishable("proved-manufacturer", "two-sources")).toBe(false);
    expect(publishable("proved-2-sources", "two-sources")).toBe(true);
    expect(publishable("proved-1", "manufacturer-or-2")).toBe(false);
  });
});
