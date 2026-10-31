import { describe, expect, it } from "vitest";
import {
  buildComponentFamilyVariantSelectors,
  chooseDefaultComponentFamilyVariant,
  createComponentFamilyPath,
  resolveComponentFamilyRoute,
  sortComponentFamilyVariants,
  type ComponentFamily,
} from "./component-families";

// Lumenier AXII 2 as in the catalog: three RHCP connectors (lengths 78/78/77)
// and an MMCX LHCP with no length.
const axii2 = [
  { slug: "axii-2-rhcp-ufl", model: "AXII 2 RHCP U.FL", specifications: { connector_type: "U.FL", polarization: "RHCP", antenna_length_mm: 77 } },
  { slug: "axii-2-rhcp-sma", model: "AXII 2 RHCP SMA", specifications: { connector_type: "SMA", polarization: "RHCP", antenna_length_mm: 78 } },
  { slug: "axii-2-mmcx-lhcp", model: "AXII 2 MMCX LHCP", specifications: { connector_type: "MMCX", polarization: "LHCP", antenna_length_mm: null } },
  { slug: "axii-2-rhcp-mmcx", model: "AXII 2 RHCP MMCX", specifications: { connector_type: "MMCX", polarization: "RHCP", antenna_length_mm: 78 } },
];

function selector(selectedSlug: string, axis: string) {
  return buildComponentFamilyVariantSelectors("video-antenna", axii2, selectedSlug).find(
    (entry) => entry.axis.key === axis,
  );
}

describe("sortComponentFamilyVariants", () => {
  it("orders by the category's axes, unknown values last", () => {
    expect(sortComponentFamilyVariants("video-antenna", axii2).map((variant) => variant.slug)).toEqual([
      "axii-2-mmcx-lhcp",
      "axii-2-rhcp-mmcx",
      "axii-2-rhcp-sma",
      "axii-2-rhcp-ufl",
    ]);
  });
});

describe("buildComponentFamilyVariantSelectors", () => {
  it("shows one selector per axis that varies, in the category's axis order", () => {
    expect(
      buildComponentFamilyVariantSelectors("video-antenna", axii2, "axii-2-rhcp-sma").map(
        (entry) => entry.axis.key,
      ),
    ).toEqual(["connector", "polarization", "length"]);
  });

  it("hides an axis with a single value", () => {
    const cherry = [
      { slug: "a", model: "A", specifications: { connector_type: "SMA", polarization: "LHCP/RHCP", antenna_length_mm: 123 } },
      { slug: "b", model: "B", specifications: { connector_type: "MMCX", polarization: "LHCP/RHCP", antenna_length_mm: 85 } },
    ];
    expect(
      buildComponentFamilyVariantSelectors("video-antenna", cherry, "a").map((entry) => entry.axis.key),
    ).toEqual(["connector", "length"]);
  });

  it("links a value to the variant keeping the other axes when it exists", () => {
    expect(selector("axii-2-rhcp-sma", "connector")?.options).toEqual([
      { value: "MMCX", isSelected: false, isAvailableWithSelection: true, targetSlug: "axii-2-rhcp-mmcx" },
      { value: "SMA", isSelected: true, isAvailableWithSelection: true, targetSlug: "axii-2-rhcp-sma" },
      // U.FL exists only at 77 mm: greyed, leads to the closest variant.
      { value: "U.FL", isSelected: false, isAvailableWithSelection: false, targetSlug: "axii-2-rhcp-ufl" },
    ]);
  });

  it("greys a combination that does not exist and links to the closest variant", () => {
    // From SMA RHCP, LHCP only exists in MMCX with no length.
    expect(selector("axii-2-rhcp-sma", "polarization")?.options).toEqual([
      { value: "LHCP", isSelected: false, isAvailableWithSelection: false, targetSlug: "axii-2-mmcx-lhcp" },
      { value: "RHCP", isSelected: true, isAvailableWithSelection: true, targetSlug: "axii-2-rhcp-sma" },
    ]);
    // From MMCX RHCP, LHCP keeps the connector (the earlier axis) — closest.
    expect(selector("axii-2-rhcp-mmcx", "polarization")?.options[0]).toMatchObject({
      value: "LHCP",
      targetSlug: "axii-2-mmcx-lhcp",
    });
  });

  it("lists an unknown value last, as null", () => {
    expect(selector("axii-2-mmcx-lhcp", "length")?.options.map((option) => option.value)).toEqual([
      77,
      78,
      null,
    ]);
  });

  it("returns nothing for a slug outside the family or a category without axes", () => {
    expect(buildComponentFamilyVariantSelectors("video-antenna", axii2, "other")).toEqual([]);
    expect(buildComponentFamilyVariantSelectors("frame", axii2, "axii-2-rhcp-sma")).toEqual([]);
  });

  it("uses KV and rotation for motors, connector only for batteries", () => {
    const motors = [
      { slug: "m1855", model: "1855KV", specifications: { kv: 1855 } },
      { slug: "m1750", model: "1750KV", specifications: { kv: 1750 } },
    ];
    expect(buildComponentFamilyVariantSelectors("motor", motors, "m1750")).toEqual([
      {
        axis: { key: "kv", specificationKey: "kv", unit: "kv" },
        options: [
          { value: 1750, isSelected: true, isAvailableWithSelection: true, targetSlug: "m1750" },
          { value: 1855, isSelected: false, isAvailableWithSelection: true, targetSlug: "m1855" },
        ],
      },
    ]);

    const batteries = [
      { slug: "xt30", model: "XT30", specifications: { connector_type: "XT30", capacity_mah: 650 } },
      { slug: "bt2", model: "BT2.0", specifications: { connector_type: "BT2.0", capacity_mah: 650 } },
    ];
    expect(
      buildComponentFamilyVariantSelectors("battery", batteries, "xt30").map((entry) => entry.axis.key),
    ).toEqual(["connector"]);
  });
});

describe("chooseDefaultComponentFamilyVariant", () => {
  it("picks the cheapest priced variant", () => {
    expect(
      chooseDefaultComponentFamilyVariant("video-antenna", axii2, {
        "axii-2-rhcp-sma": 2490,
        "axii-2-rhcp-ufl": 1990,
        "axii-2-mmcx-lhcp": null,
      })?.slug,
    ).toBe("axii-2-rhcp-ufl");
  });

  it("falls back to the first variant in axis order without any price", () => {
    expect(chooseDefaultComponentFamilyVariant("video-antenna", axii2, {})?.slug).toBe(
      "axii-2-mmcx-lhcp",
    );
    expect(chooseDefaultComponentFamilyVariant("video-antenna", [], {})).toBeNull();
  });
});

describe("resolveComponentFamilyRoute", () => {
  const family: ComponentFamily = {
    id: "f1",
    categorySlug: "video-antenna",
    brand: "Lumenier",
    name: "AXII 2",
    slug: "lumenier-axii-2",
    description: null,
    imageUrl: null,
    updatedAt: "2026-10-31T00:00:00Z",
    memberSlugs: ["axii-2-rhcp-sma", "axii-2-rhcp-mmcx"],
  };

  it("tells a family page, a variant page and a standalone product apart", () => {
    expect(resolveComponentFamilyRoute([family], "video-antenna", "lumenier-axii-2")).toEqual({
      kind: "family",
      family,
    });
    expect(resolveComponentFamilyRoute([family], "video-antenna", "axii-2-rhcp-mmcx")).toEqual({
      kind: "variant",
      family,
    });
    expect(resolveComponentFamilyRoute([family], "video-antenna", "other")).toEqual({
      kind: "standalone",
    });
    // Same slug under another category is not this family.
    expect(resolveComponentFamilyRoute([family], "motor", "lumenier-axii-2")).toEqual({
      kind: "standalone",
    });
  });

  it("builds the family's canonical path", () => {
    expect(createComponentFamilyPath(family)).toBe("/builder/components/video-antenna/lumenier-axii-2");
  });
});
