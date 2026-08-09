import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import { publishGenericProviderProduct } from "../generic-component-publication/generic-component-publication";
import type {
  GenericPublicationRepository,
  PublishGenericProviderProductInput,
  PublishGenericProviderProductResult,
} from "../generic-component-publication/generic-component-publication-types";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "./video-antenna-config";

export type VideoAntennaPublicationRepository = GenericPublicationRepository<
  "video-antenna",
  VideoAntennaSpecifications
>;
export type PublishVideoAntennaProviderProductInput =
  PublishGenericProviderProductInput<VideoAntennaSpecifications>;
export type PublishVideoAntennaProviderProductResult =
  PublishGenericProviderProductResult<"video-antenna">;

export function publishVideoAntennaProviderProduct(args: {
  repository: VideoAntennaPublicationRepository;
  input: PublishVideoAntennaProviderProductInput;
  clock?: { now(): Date };
}) {
  return publishGenericProviderProduct(VIDEO_ANTENNA_PUBLICATION_CONFIG, args);
}
