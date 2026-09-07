import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import { publishGenericProviderProduct } from "../generic-component-publication/generic-component-publication";
import type {
  GenericPublicationRepository,
  PublishGenericProviderProductInput,
  PublishGenericProviderProductResult,
} from "../generic-component-publication/generic-component-publication-types";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "./digital-vtx-system-config";

export type DigitalVtxSystemPublicationRepository = GenericPublicationRepository<
  "digital-vtx-system",
  DigitalVtxSystemSpecifications
>;
export type PublishDigitalVtxSystemProviderProductInput =
  PublishGenericProviderProductInput<DigitalVtxSystemSpecifications>;
export type PublishDigitalVtxSystemProviderProductResult =
  PublishGenericProviderProductResult<"digital-vtx-system">;

export function publishDigitalVtxSystemProviderProduct(args: {
  repository: DigitalVtxSystemPublicationRepository;
  input: PublishDigitalVtxSystemProviderProductInput;
  clock?: { now(): Date };
}) {
  return publishGenericProviderProduct(
    DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
    args,
  );
}
