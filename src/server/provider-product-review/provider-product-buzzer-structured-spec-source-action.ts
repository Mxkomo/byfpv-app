"use server";

import { saveGenericStructuredSpecSourceAction } from "../generic-component-publication/generic-structured-spec-source-action";
import { BUZZER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/buzzer-config";

export async function saveProviderProductBuzzerStructuredSpecSourceAction(
  formData: FormData,
) {
  return saveGenericStructuredSpecSourceAction(
    BUZZER_PUBLICATION_CONFIG,
    formData,
  );
}
