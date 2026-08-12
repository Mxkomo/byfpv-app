import type { BuzzerSpecifications } from "../../features/catalog/buzzer-specifications";
import { publishGenericProviderProduct } from "../generic-component-publication/generic-component-publication";
import type {
  GenericPublicationRepository,
  PublishGenericProviderProductInput,
  PublishGenericProviderProductResult,
} from "../generic-component-publication/generic-component-publication-types";
import { BUZZER_PUBLICATION_CONFIG } from "./buzzer-config";

export type BuzzerPublicationRepository = GenericPublicationRepository<
  "buzzer",
  BuzzerSpecifications
>;
export type PublishBuzzerProviderProductInput =
  PublishGenericProviderProductInput<BuzzerSpecifications>;
export type PublishBuzzerProviderProductResult =
  PublishGenericProviderProductResult<"buzzer">;

export function publishBuzzerProviderProduct(args: {
  repository: BuzzerPublicationRepository;
  input: PublishBuzzerProviderProductInput;
  clock?: { now(): Date };
}) {
  return publishGenericProviderProduct(BUZZER_PUBLICATION_CONFIG, args);
}
