import { createBuilderComponentDetailPath } from "../../app/[locale]/builder/builder-component-detail";
import type {
  ComponentPublicationResult,
} from "../component-publication-dispatch";
import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";

type SuccessfulPublicationRevalidationInput = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    category: K;
    providerProductId: string;
    result: ComponentPublicationResult<K>;
  }>;
}[AvailableComponentPublicationCategory];

function publicComponentSlug(
  input: SuccessfulPublicationRevalidationInput,
) {
  switch (input.category) {
    case "battery":
      return input.result.slug;
    case "fpv-camera":
      return input.result.slug;
    case "video-transmitter":
      return input.result.slug;
    case "video-antenna":
      return input.result.slug;
    case "digital-vtx-system":
      return input.result.slug;
    case "radio-receiver":
      return input.result.slug;
    case "gps-module":
      return input.result.slug;
    case "buzzer":
      return input.result.slug;
    case "esc":
      return input.result.slug;
    case "flight-controller":
      return input.result.slug;
    case "frame":
      return input.result.slug;
    case "motor":
      return input.result.slug;
    case "propeller":
      return input.result.publicComponentSlug;
    default:
      return assertNever(input);
  }
}

export function createProviderProductComponentPublicationRevalidationPaths(
  input: SuccessfulPublicationRevalidationInput,
): readonly string[] {
  const detailPath = createBuilderComponentDetailPath(
    input.category,
    publicComponentSlug(input),
  );
  const paths = [
    "/components",
    `/components/${input.category}`,
    `/builder/select/${input.category}`,
    `/review/${input.providerProductId}`,
    `/review/${input.providerProductId}/publication`,
    detailPath,
  ].filter((path): path is string => path !== null);

  return Object.freeze([...new Set(paths)]);
}

function assertNever(value: never): never {
  void value;
  throw new Error("Unsupported publication revalidation category.");
}
