import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import { publishGenericProviderProduct } from "../generic-component-publication/generic-component-publication";
import type {
  GenericPublicationRepository,
  PublishGenericProviderProductInput,
  PublishGenericProviderProductResult,
} from "../generic-component-publication/generic-component-publication-types";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "./radio-receiver-config";

export type RadioReceiverPublicationRepository = GenericPublicationRepository<
  "radio-receiver",
  RadioReceiverSpecifications
>;
export type PublishRadioReceiverProviderProductInput =
  PublishGenericProviderProductInput<RadioReceiverSpecifications>;
export type PublishRadioReceiverProviderProductResult =
  PublishGenericProviderProductResult<"radio-receiver">;

export function publishRadioReceiverProviderProduct(args: {
  repository: RadioReceiverPublicationRepository;
  input: PublishRadioReceiverProviderProductInput;
  clock?: { now(): Date };
}) {
  return publishGenericProviderProduct(RADIO_RECEIVER_PUBLICATION_CONFIG, args);
}
