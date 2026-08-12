"use server";

import { saveGenericStructuredSpecSourceAction } from "../generic-component-publication/generic-structured-spec-source-action";
import { GPS_MODULE_PUBLICATION_CONFIG } from "../generic-component-publication-configs/gps-module-config";

export async function saveProviderProductGpsModuleStructuredSpecSourceAction(
  formData: FormData,
) {
  return saveGenericStructuredSpecSourceAction(
    GPS_MODULE_PUBLICATION_CONFIG,
    formData,
  );
}
