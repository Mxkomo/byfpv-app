"use client";

import { useTranslations } from "next-intl";
import { getComponentFamilyAxes } from "@/features/catalog/component-families";
import type { FilterEntryBase, FilterRow } from "../catalog-filter-engine";

type EntryWithSpecifications = FilterEntryBase & { component: { specifications?: unknown } };

/** Libellé court d'une variante de famille : les seuls axes qui varient
 * dans la famille (connecteur, polarisation, longueur ; KV, rotation). */
export function useFamilyVariantLabel(category: string) {
  const tDetail = useTranslations("Builder.detail");
  const tSpec = useTranslations("SpecValue");
  const axes = getComponentFamilyAxes(category);

  return <E extends EntryWithSpecifications>(entry: E, row: FilterRow<E>) => {
    const specification = (candidate: E) => (candidate.component.specifications ?? {}) as Record<string, unknown>;
    const parts = axes.flatMap((axis) => {
      const values = new Set(row.entries.map((candidate) => specification(candidate)[axis.specificationKey] ?? null));
      if (values.size < 2) return [];
      const value = specification(entry)[axis.specificationKey];
      if (typeof value !== "string" && typeof value !== "number") return [tSpec("notSpecified")];
      if (axis.unit === "mm") return [tDetail("variantValueMm", { value })];
      if (axis.unit === "kv") return [tDetail("variantValueKv", { value })];
      return [String(value)];
    });
    return parts.length > 0 ? parts.join(" · ") : entry.component.model;
  };
}
