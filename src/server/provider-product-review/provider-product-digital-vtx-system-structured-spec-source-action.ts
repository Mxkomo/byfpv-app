"use server";

import { saveGenericStructuredSpecSourceAction } from "../generic-component-publication/generic-structured-spec-source-action";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "../generic-component-publication-configs/digital-vtx-system-config";

export async function saveProviderProductDigitalVtxSystemStructuredSpecSourceAction(
  formData: FormData,
) {
  return saveGenericStructuredSpecSourceAction(
    DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
    formData,
  );
}
