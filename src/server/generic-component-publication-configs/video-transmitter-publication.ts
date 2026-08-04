import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import { publishGenericProviderProduct } from "../generic-component-publication/generic-component-publication";
import type {
  GenericPublicationRepository,
  PublishGenericProviderProductInput,
  PublishGenericProviderProductResult,
} from "../generic-component-publication/generic-component-publication-types";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "./video-transmitter-config";

export type VideoTransmitterPublicationRepository = GenericPublicationRepository<
  "video-transmitter",
  VideoTransmitterSpecifications
>;
export type PublishVideoTransmitterProviderProductInput =
  PublishGenericProviderProductInput<VideoTransmitterSpecifications>;
export type PublishVideoTransmitterProviderProductResult =
  PublishGenericProviderProductResult<"video-transmitter">;

export function publishVideoTransmitterProviderProduct(args: {
  repository: VideoTransmitterPublicationRepository;
  input: PublishVideoTransmitterProviderProductInput;
  clock?: { now(): Date };
}) {
  return publishGenericProviderProduct(VIDEO_TRANSMITTER_PUBLICATION_CONFIG, args);
}
