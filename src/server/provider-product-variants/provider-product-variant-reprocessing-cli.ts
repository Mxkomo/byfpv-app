import type { ReprocessProviderProductVariantsInput } from "./provider-product-variant-reprocessing";

const USAGE =
  "Usage: --provider aliexpress (--provider-product-id <uuid> | --external-product-id <id>)";

export function parseProviderProductVariantReprocessingCliArgs(
  args: readonly string[],
): ReprocessProviderProductVariantsInput {
  const values = new Map<string, string>();

  for (let index = 0; index < args.length; index += 2) {
    const name = args[index];
    const value = args[index + 1];

    if (!name?.startsWith("--") || !value || value.startsWith("--")) {
      throw new Error(USAGE);
    }

    values.set(name, value);
  }

  const provider = values.get("--provider");
  const providerProductId = values.get("--provider-product-id");
  const externalProductId = values.get("--external-product-id");
  const knownOptions = new Set([
    "--provider",
    "--provider-product-id",
    "--external-product-id",
  ]);

  if (
    provider !== "aliexpress" ||
    [...values.keys()].some((key) => !knownOptions.has(key)) ||
    Number(Boolean(providerProductId)) + Number(Boolean(externalProductId)) !== 1
  ) {
    throw new Error(USAGE);
  }

  return {
    provider,
    providerProductId,
    externalProductId,
  };
}
