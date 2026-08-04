"use server";

import { saveGenericStructuredSpecSourceAction } from "../generic-component-publication/generic-structured-spec-source-action";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-transmitter-config";

export async function saveProviderProductVideoTransmitterStructuredSpecSourceAction(
  formData: FormData,
) {
  return saveGenericStructuredSpecSourceAction(
    VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
    formData,
  );
}
