import type { z } from "zod";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ExtractedSpecValue } from "../product-spec-extraction/product-spec-types";

/**
 * Field metadata for the generic structured-source and publication forms.
 * Derived once per category from the catalog Zod schema + hand-authored
 * labels — see `describeCatalogField` below for how nullability/input type
 * come straight from the schema rather than being hand-declared per field.
 */
export type GenericPublicationFieldDefinition = Readonly<{
  name: string;
  label: string;
  inputType: "text" | "number" | "boolean" | "list";
  nullable: boolean;
  unit?: string;
}>;

/**
 * The single opt-in "critical field" pattern mirrored from fpv-camera's
 * `video_system`: a free-text catalog field that (a) falls back to a
 * classifier-extracted enum value when no human override is present, (b)
 * gets a placeholder-text blocker check, and (c) gets a
 * confirmed-value-differs-from-extraction warning. Most categories won't
 * have one of these; battery/camera/video-transmitter all do (their
 * compatibility-gating "system" field).
 */
export type GenericPublicationCriticalFieldConfig = Readonly<{
  /** Catalog specification field name, e.g. "video_system". */
  catalogField: string;
  /**
   * Extraction key holding the human-confirmed exact text, written by the
   * structured-source adapter (mirrors camera's `videoSystemText`). Read
   * first; if present, used as-is.
   */
  preferredExtractionKey: string;
  /**
   * Extraction key holding the classifier's raw enum value (mirrors
   * camera's `videoSystem`). Used only when `preferredExtractionKey` is
   * absent, after `normalizeRawValue`.
   */
  rawExtractionKey: string;
  /** Normalizes the raw enum value into display text, e.g. "analog" -> "Analog". */
  normalizeRawValue: (value: string) => string;
}>;

export type GenericPublicationCategoryConfig<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = Readonly<{
  category: TCategory;
  /** French display name used in messages, e.g. "émetteur vidéo". */
  categoryDisplayName: string;
  specsSchema: z.ZodType<TSpecs>;
  structuredSourceVersion: string;
  extractorVersion: string;
  /** Ordered list of specification field names, matching `specsSchema.shape`. */
  specificationFields: readonly (keyof TSpecs & string)[];
  fieldMeta: Readonly<Record<string, { label: string; unit?: string }>>;
  criticalField?: GenericPublicationCriticalFieldConfig;
  titleSignalKeywords: readonly string[];
}>;

function unwrapNullable(schema: z.ZodTypeAny): {
  inner: z.ZodTypeAny;
  nullable: boolean;
} {
  // Zod v4 exposes the runtime type tag as `def.type` (e.g. "nullable",
  // "number", "boolean") — not v3's `_def.typeName` (e.g. "ZodNullable").
  const def = (schema as unknown as { def?: { type?: string; innerType?: z.ZodTypeAny } })
    .def;

  // An optional field (added after rows were published, e.g. the VTX's
  // includes_camera) is described by its inner type.
  if (def?.type === "optional" && def.innerType) {
    return unwrapNullable(def.innerType);
  }

  if (def?.type === "nullable" && def.innerType) {
    return { inner: def.innerType, nullable: true };
  }

  return { inner: schema, nullable: false };
}

/**
 * Derives input type + nullability from a catalog Zod field, instead of
 * hand-declaring them per field (removes a class of copy-paste drift
 * between the catalog schema and the form/quality config).
 */
export function describeCatalogField(schema: z.ZodTypeAny): {
  inputType: "text" | "number" | "boolean" | "list";
  nullable: boolean;
} {
  const { inner, nullable } = unwrapNullable(schema);
  const typeName = (inner as unknown as { def?: { type?: string } }).def?.type;

  if (typeName === "number") {
    return { inputType: "number", nullable };
  }

  if (typeName === "boolean") {
    return { inputType: "boolean", nullable };
  }

  if (typeName === "array") {
    return { inputType: "list", nullable };
  }

  return { inputType: "text", nullable };
}

export function buildFieldDefinitions<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
): readonly GenericPublicationFieldDefinition[] {
  const shape = (config.specsSchema as unknown as { shape?: Record<string, z.ZodTypeAny> })
    .shape;

  if (!shape) {
    throw new Error(
      `Catalog schema for ${config.category} does not expose a Zod object shape.`,
    );
  }

  return config.specificationFields.map((name) => {
    const meta = config.fieldMeta[name];

    if (!meta) {
      throw new Error(
        `Missing field metadata for ${config.category}.${String(name)}.`,
      );
    }

    const { inputType, nullable } = describeCatalogField(shape[name]);

    return {
      name,
      label: meta.label,
      unit: meta.unit,
      inputType,
      nullable,
    };
  });
}

export function extractionValueFor(
  specifications: Record<string, unknown>,
  key: string,
): ExtractedSpecValue<unknown> | undefined {
  const value = specifications[key];

  return value !== undefined &&
    value !== null &&
    typeof value === "object" &&
    "value" in value
    ? (value as ExtractedSpecValue<unknown>)
    : undefined;
}
