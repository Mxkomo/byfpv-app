// Product families (docs/product-families-2026-10-31.md): a family groups the
// variants of one product; each variant stays a catalog component with its
// own page, specifications, offers and compatibility. Pure helpers only —
// the loader lives in load-component-families.ts.

export type ComponentFamily = Readonly<{
  id: string;
  categorySlug: string;
  brand: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  updatedAt: string;
  /** Active variants, by slug (order not significant). */
  memberSlugs: readonly string[];
}>;

/** A variant axis, read from the variant's own specifications — the same
 * keys as the unique index components_family_variant_axes_key. */
export type ComponentFamilyAxis = Readonly<{
  key: "connector" | "polarization" | "length" | "kv" | "rotation";
  specificationKey: string;
  unit: "mm" | "kv" | null;
}>;

const AXES_BY_CATEGORY: Readonly<Record<string, readonly ComponentFamilyAxis[]>> = {
  "video-antenna": [
    { key: "connector", specificationKey: "connector_type", unit: null },
    { key: "polarization", specificationKey: "polarization", unit: null },
    { key: "length", specificationKey: "antenna_length_mm", unit: "mm" },
  ],
  motor: [
    { key: "kv", specificationKey: "kv", unit: "kv" },
    { key: "rotation", specificationKey: "rotation_direction", unit: null },
  ],
  battery: [{ key: "connector", specificationKey: "connector_type", unit: null }],
};

export function getComponentFamilyAxes(categorySlug: string): readonly ComponentFamilyAxis[] {
  return AXES_BY_CATEGORY[categorySlug] ?? [];
}

export type ComponentFamilyVariant = Readonly<{
  slug: string;
  model: string;
  specifications: Readonly<Record<string, unknown>>;
}>;

type AxisValue = string | number | null;

function axisValue(variant: ComponentFamilyVariant, axis: ComponentFamilyAxis): AxisValue {
  const value = variant.specifications[axis.specificationKey];
  return typeof value === "string" || typeof value === "number" ? value : null;
}

function compareAxisValues(first: AxisValue, second: AxisValue) {
  // Unknown values last, numbers ascending, text alphabetically.
  if (first === second) return 0;
  if (first === null) return 1;
  if (second === null) return -1;
  if (typeof first === "number" && typeof second === "number") return first - second;
  return String(first).localeCompare(String(second), "en", { numeric: true });
}

/** Variants in axis order (first axis first), for a stable display order. */
export function sortComponentFamilyVariants<T extends ComponentFamilyVariant>(
  categorySlug: string,
  variants: readonly T[],
): T[] {
  const axes = getComponentFamilyAxes(categorySlug);
  return [...variants].sort((first, second) => {
    for (const axis of axes) {
      const order = compareAxisValues(axisValue(first, axis), axisValue(second, axis));
      if (order !== 0) return order;
    }
    return first.slug.localeCompare(second.slug);
  });
}

export type ComponentFamilyAxisOption = Readonly<{
  value: AxisValue;
  isSelected: boolean;
  /** Whether a variant combines this value with the selected variant's
   * other axes; false = greyed, the link then goes to the closest variant. */
  isAvailableWithSelection: boolean;
  targetSlug: string;
}>;

export type ComponentFamilyAxisSelector = Readonly<{
  axis: ComponentFamilyAxis;
  options: readonly ComponentFamilyAxisOption[];
}>;

/** One selector per axis whose value differs between variants (an axis with
 * a single value is not a choice). Every option links to a variant: the one
 * keeping the selected variant's other axes when it exists, else the closest
 * one (most other axes kept, earliest axes first). */
export function buildComponentFamilyVariantSelectors(
  categorySlug: string,
  variants: readonly ComponentFamilyVariant[],
  selectedSlug: string,
): ComponentFamilyAxisSelector[] {
  const axes = getComponentFamilyAxes(categorySlug);
  const sortedVariants = sortComponentFamilyVariants(categorySlug, variants);
  const selected = sortedVariants.find((variant) => variant.slug === selectedSlug);

  if (!selected) {
    return [];
  }

  return axes.flatMap((axis) => {
    const values: AxisValue[] = [];
    for (const variant of sortedVariants) {
      const value = axisValue(variant, axis);
      if (!values.includes(value)) values.push(value);
    }

    if (values.length < 2) {
      return [];
    }

    values.sort(compareAxisValues);
    const otherAxes = axes.filter((other) => other !== axis);

    const options = values.map((value): ComponentFamilyAxisOption => {
      const candidates = sortedVariants.filter((variant) => axisValue(variant, axis) === value);
      const score = (variant: ComponentFamilyVariant) =>
        otherAxes.reduce(
          (total, other, index) =>
            axisValue(variant, other) === axisValue(selected, other)
              ? total + 2 ** (otherAxes.length - index)
              : total,
          0,
        );
      const fullScore = 2 ** (otherAxes.length + 1) - 2;
      let best = candidates[0];
      for (const candidate of candidates) {
        if (score(candidate) > score(best)) best = candidate;
      }

      return {
        value,
        isSelected: value === axisValue(selected, axis),
        isAvailableWithSelection: score(best) === fullScore,
        targetSlug: best.slug,
      };
    });

    return [{ axis, options }];
  });
}

/** The variant a family page shows first: the cheapest one with a price,
 * else the first in axis order. */
export function chooseDefaultComponentFamilyVariant<T extends ComponentFamilyVariant>(
  categorySlug: string,
  variants: readonly T[],
  priceCentsBySlug: Readonly<Record<string, number | null | undefined>>,
): T | null {
  const sortedVariants = sortComponentFamilyVariants(categorySlug, variants);
  let cheapest: T | null = null;

  for (const variant of sortedVariants) {
    const price = priceCentsBySlug[variant.slug];
    if (typeof price !== "number") continue;
    const cheapestPrice = cheapest ? priceCentsBySlug[cheapest.slug] : null;
    if (cheapest === null || price < (cheapestPrice as number)) cheapest = variant;
  }

  return cheapest ?? sortedVariants[0] ?? null;
}

export type ComponentFamilyRoute =
  | Readonly<{ kind: "family"; family: ComponentFamily }>
  | Readonly<{ kind: "variant"; family: ComponentFamily }>
  | Readonly<{ kind: "standalone" }>;

/** What /builder/components/<category>/<slug> names: a family page, a
 * variant of a family (its own page, canonical to the family), or a
 * component without a family. */
export function resolveComponentFamilyRoute(
  families: readonly ComponentFamily[],
  categorySlug: string,
  slug: string,
): ComponentFamilyRoute {
  for (const family of families) {
    if (family.categorySlug !== categorySlug) continue;
    if (family.slug === slug) return { kind: "family", family };
    if (family.memberSlugs.includes(slug)) return { kind: "variant", family };
  }
  return { kind: "standalone" };
}

export function createComponentFamilyPath(family: Pick<ComponentFamily, "categorySlug" | "slug">) {
  return `/builder/components/${family.categorySlug}/${family.slug}`;
}
