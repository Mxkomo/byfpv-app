"use server";

import { saveGenericStructuredSpecSourceAction } from "../generic-component-publication/generic-structured-spec-source-action";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-antenna-config";

export async function saveProviderProductVideoAntennaStructuredSpecSourceAction(
  formData: FormData,
) {
  return saveGenericStructuredSpecSourceAction(
    VIDEO_ANTENNA_PUBLICATION_CONFIG,
    formData,
  );
}
