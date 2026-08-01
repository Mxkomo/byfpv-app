import type { PublicComponentSlugRepairInput } from "./public-component-slug-repair-types";

export type PublicComponentSlugRepairCliInput = {
  repair: PublicComponentSlugRepairInput;
  dryRun: boolean;
};

const REQUIRED_EXECUTION_CONFIRMATION = "REPAIR-PUBLIC-COMPONENT-SLUG";

function parseArguments(arguments_: string[]) {
  const values = new Map<string, string>();
  const flags = new Set<string>();

  for (let index = 0; index < arguments_.length; index += 1) {
    const argument = arguments_[index];

    if (!argument?.startsWith("--")) {
      throw new Error(`Argument inattendu : ${argument ?? ""}`);
    }

    if (argument === "--dry-run" || argument === "--execute") {
      flags.add(argument);
      continue;
    }

    const value = arguments_[index + 1];

    if (!value || value.startsWith("--")) {
      throw new Error(`Valeur manquante pour ${argument}.`);
    }

    values.set(argument, value);
    index += 1;
  }

  return { values, flags };
}

function required(values: Map<string, string>, name: string) {
  const value = values.get(name)?.trim();

  if (!value) {
    throw new Error(`Argument requis : ${name}.`);
  }

  return value;
}

export function parsePublicComponentSlugRepairCliArgs(
  arguments_: string[],
): PublicComponentSlugRepairCliInput {
  const { values, flags } = parseArguments(arguments_);
  const dryRun = flags.has("--dry-run");
  const execute = flags.has("--execute");

  if (dryRun === execute) {
    throw new Error("Choisissez exactement un mode : --dry-run ou --execute.");
  }

  if (
    execute &&
    values.get("--confirm-local-write") !== REQUIRED_EXECUTION_CONFIRMATION
  ) {
    throw new Error(
      `L’exécution exige --confirm-local-write ${REQUIRED_EXECUTION_CONFIRMATION}.`,
    );
  }

  const revision = Number(required(values, "--structured-source-revision"));

  if (!Number.isSafeInteger(revision) || revision < 1) {
    throw new Error("La révision de source structurée est invalide.");
  }

  const category = required(values, "--category");

  if (category !== "motor") {
    throw new Error("Cette réparation ciblée accepte uniquement la catégorie motor.");
  }

  return {
    dryRun,
    repair: {
      componentId: required(values, "--component-id"),
      providerProductId: required(values, "--provider-product-id"),
      publicationId: required(values, "--publication-id"),
      expectedOldSlug: required(values, "--old-slug"),
      newSlug: required(values, "--new-slug"),
      expectedBrand: required(values, "--brand"),
      expectedModel: required(values, "--model"),
      expectedCategory: "motor",
      expectedStructuredSourceRevision: revision,
      reason: required(values, "--reason"),
      createdBy: "administrative-slug-repair",
    },
  };
}
