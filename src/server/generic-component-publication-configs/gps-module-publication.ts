import type { GpsModuleSpecifications } from "../../features/catalog/gps-module-specifications";
import { publishGenericProviderProduct } from "../generic-component-publication/generic-component-publication";
import type {
  GenericPublicationRepository,
  PublishGenericProviderProductInput,
  PublishGenericProviderProductResult,
} from "../generic-component-publication/generic-component-publication-types";
import { GPS_MODULE_PUBLICATION_CONFIG } from "./gps-module-config";

export type GpsModulePublicationRepository = GenericPublicationRepository<
  "gps-module",
  GpsModuleSpecifications
>;
export type PublishGpsModuleProviderProductInput =
  PublishGenericProviderProductInput<GpsModuleSpecifications>;
export type PublishGpsModuleProviderProductResult =
  PublishGenericProviderProductResult<"gps-module">;

export function publishGpsModuleProviderProduct(args: {
  repository: GpsModulePublicationRepository;
  input: PublishGpsModuleProviderProductInput;
  clock?: { now(): Date };
}) {
  return publishGenericProviderProduct(GPS_MODULE_PUBLICATION_CONFIG, args);
}
