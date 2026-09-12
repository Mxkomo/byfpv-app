import {
  isBuilderProductRouteSlug,
  type BuilderProductRouteSlug,
} from "../../../features/builder/builder-component-routes";
import { createBuilderComponentComparisonPath } from "./builder-component-comparison";

export const BUILDER_COMPARISON_SELECTION_VERSION = 1 as const;
export const BUILDER_COMPARISON_MAX_PRODUCTS = 4;
export const BYFPV_BUILDER_COMPARISON_STORAGE_KEY =
  "byfpv.builder-comparison.v1";

export type BuilderComparisonSelectionV1 = {
  version: typeof BUILDER_COMPARISON_SELECTION_VERSION;
  category: BuilderProductRouteSlug | null;
  componentSlugs: string[];
};

export type BuilderComparisonProduct = {
  category: BuilderProductRouteSlug;
  slug: string;
  brand: string;
  model: string;
};

export type BuilderComparisonMutationCode =
  | "added"
  | "removed"
  | "removed-noop"
  | "duplicate"
  | "limit-reached"
  | "invalid-product"
  | "category-replaced"
  | "cleared";

export type BuilderComparisonMutationResult = {
  selection: BuilderComparisonSelectionV1;
  code: BuilderComparisonMutationCode;
  changed: boolean;
  message: string;
};

/** Codes for the non-mutation notices (parsing/sanitizing a persisted or
 * shared selection) — added alongside the existing French `message` (kept
 * as-is, still asserted on by tests) so the UI layer can translate instead
 * of displaying it verbatim. Purely additive metadata: doesn't change
 * which branch runs or what `selection`/`wasReset` come out as. */
export type BuilderComparisonNoticeCode =
  | "invalid-selection-reset"
  | "corrupted-selection-reset"
  | "partial-selection-cleanup";

export type BuilderComparisonSelectionParseResult = {
  selection: BuilderComparisonSelectionV1;
  wasReset: boolean;
  message: string | null;
  code: BuilderComparisonNoticeCode | null;
};

export type BuilderComparisonStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

const PUBLIC_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function createEmptyBuilderComparisonSelection(): BuilderComparisonSelectionV1 {
  return {
    version: BUILDER_COMPARISON_SELECTION_VERSION,
    category: null,
    componentSlugs: [],
  };
}

export function isValidBuilderComparisonProductSlug(
  value: unknown,
): value is string {
  return (
    typeof value === "string" &&
    value.length <= 200 &&
    PUBLIC_SLUG_PATTERN.test(value)
  );
}

function normalizeSlugs(values: unknown[]) {
  const slugs: string[] = [];

  for (const value of values) {
    if (
      !isValidBuilderComparisonProductSlug(value) ||
      slugs.includes(value) ||
      slugs.length >= BUILDER_COMPARISON_MAX_PRODUCTS
    ) {
      continue;
    }

    slugs.push(value);
  }

  return slugs;
}

export function sanitizeBuilderComparisonSelection(
  input: unknown,
): BuilderComparisonSelectionParseResult {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input) ||
    !("version" in input) ||
    input.version !== BUILDER_COMPARISON_SELECTION_VERSION ||
    !("category" in input) ||
    !("componentSlugs" in input) ||
    !Array.isArray(input.componentSlugs)
  ) {
    return {
      selection: createEmptyBuilderComparisonSelection(),
      wasReset: true,
      message: "La sélection de comparaison était invalide et a été réinitialisée.",
      code: "invalid-selection-reset",
    };
  }

  const category =
    typeof input.category === "string" &&
    isBuilderProductRouteSlug(input.category)
      ? input.category
      : input.category === null
        ? null
        : undefined;

  if (category === undefined) {
    return {
      selection: createEmptyBuilderComparisonSelection(),
      wasReset: true,
      message:
        "La catégorie de comparaison était invalide et la sélection a été réinitialisée.",
      code: "invalid-selection-reset",
    };
  }

  const componentSlugs = normalizeSlugs(input.componentSlugs);
  const canonicalCategory = componentSlugs.length > 0 ? category : null;

  if (canonicalCategory === null && componentSlugs.length > 0) {
    return {
      selection: createEmptyBuilderComparisonSelection(),
      wasReset: true,
      message: "La sélection de comparaison était invalide et a été réinitialisée.",
      code: "invalid-selection-reset",
    };
  }

  const selection: BuilderComparisonSelectionV1 = {
    version: BUILDER_COMPARISON_SELECTION_VERSION,
    category: canonicalCategory,
    componentSlugs,
  };
  const wasReset =
    componentSlugs.length !== input.componentSlugs.length ||
    input.category !== canonicalCategory;

  return {
    selection,
    wasReset,
    message: wasReset
      ? "La sélection de comparaison contenait des données invalides qui ont été supprimées."
      : null,
    code: wasReset ? "partial-selection-cleanup" : null,
  };
}

export function parseBuilderComparisonSelection(
  value: string | null,
): BuilderComparisonSelectionParseResult {
  if (value === null) {
    return {
      selection: createEmptyBuilderComparisonSelection(),
      wasReset: false,
      message: null,
      code: null,
    };
  }

  try {
    return sanitizeBuilderComparisonSelection(JSON.parse(value));
  } catch {
    return {
      selection: createEmptyBuilderComparisonSelection(),
      wasReset: true,
      message:
        "La sélection de comparaison enregistrée était corrompue et a été réinitialisée.",
      code: "corrupted-selection-reset",
    };
  }
}

export function serializeBuilderComparisonSelection(
  selection: BuilderComparisonSelectionV1,
) {
  return JSON.stringify(sanitizeBuilderComparisonSelection(selection).selection);
}

export function readBuilderComparisonSelection(
  storage: BuilderComparisonStorage,
): BuilderComparisonSelectionParseResult {
  return parseBuilderComparisonSelection(
    storage.getItem(BYFPV_BUILDER_COMPARISON_STORAGE_KEY),
  );
}

export function writeBuilderComparisonSelection(
  storage: BuilderComparisonStorage,
  selection: BuilderComparisonSelectionV1,
) {
  storage.setItem(
    BYFPV_BUILDER_COMPARISON_STORAGE_KEY,
    serializeBuilderComparisonSelection(selection),
  );
}

export function addBuilderComparisonProduct(
  selection: BuilderComparisonSelectionV1,
  product: BuilderComparisonProduct,
): BuilderComparisonMutationResult {
  if (!isValidBuilderComparisonProductSlug(product.slug)) {
    return {
      selection,
      code: "invalid-product",
      changed: false,
      message: "Ce produit ne peut pas être ajouté à la comparaison.",
    };
  }

  if (selection.category !== null && selection.category !== product.category) {
    return {
      selection: {
        version: BUILDER_COMPARISON_SELECTION_VERSION,
        category: product.category,
        componentSlugs: [product.slug],
      },
      code: "category-replaced",
      changed: true,
      message:
        "La sélection de comparaison précédente a été remplacée car les composants appartiennent à une autre catégorie.",
    };
  }

  if (selection.componentSlugs.includes(product.slug)) {
    return {
      selection,
      code: "duplicate",
      changed: false,
      message: `${product.brand} ${product.model} est déjà dans la comparaison.`,
    };
  }

  if (selection.componentSlugs.length >= BUILDER_COMPARISON_MAX_PRODUCTS) {
    return {
      selection,
      code: "limit-reached",
      changed: false,
      message: "La comparaison est limitée à quatre produits.",
    };
  }

  return {
    selection: {
      version: BUILDER_COMPARISON_SELECTION_VERSION,
      category: product.category,
      componentSlugs: [...selection.componentSlugs, product.slug],
    },
    code: "added",
    changed: true,
    message: `${product.brand} ${product.model} a été ajouté à la comparaison.`,
  };
}

export function removeBuilderComparisonProduct(
  selection: BuilderComparisonSelectionV1,
  product: BuilderComparisonProduct,
): BuilderComparisonMutationResult {
  const componentSlugs = selection.componentSlugs.filter(
    (slug) => slug !== product.slug,
  );

  if (componentSlugs.length === selection.componentSlugs.length) {
    return {
      selection,
      code: "removed-noop",
      changed: false,
      message: `${product.brand} ${product.model} n’était pas dans la comparaison.`,
    };
  }

  return {
    selection: {
      version: BUILDER_COMPARISON_SELECTION_VERSION,
      category: componentSlugs.length > 0 ? selection.category : null,
      componentSlugs,
    },
    code: "removed",
    changed: true,
    message: `${product.brand} ${product.model} a été retiré de la comparaison.`,
  };
}

export function toggleBuilderComparisonProduct(
  selection: BuilderComparisonSelectionV1,
  product: BuilderComparisonProduct,
) {
  return selection.category === product.category &&
    selection.componentSlugs.includes(product.slug)
    ? removeBuilderComparisonProduct(selection, product)
    : addBuilderComparisonProduct(selection, product);
}

export function clearBuilderComparisonSelection(
  selection: BuilderComparisonSelectionV1,
): BuilderComparisonMutationResult {
  return {
    selection: createEmptyBuilderComparisonSelection(),
    code: "cleared",
    changed:
      selection.category !== null || selection.componentSlugs.length > 0,
    message: "La sélection de comparaison a été vidée.",
  };
}

export function createBuilderComparisonSelectionPath(
  selection: BuilderComparisonSelectionV1,
) {
  return createBuilderComponentComparisonPath({
    category: selection.category,
    componentSlugs: selection.componentSlugs,
  });
}
