"use server";

import { saveGenericStructuredSpecSourceAction } from "../generic-component-publication/generic-structured-spec-source-action";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/radio-receiver-config";

export async function saveProviderProductRadioReceiverStructuredSpecSourceAction(
  formData: FormData,
) {
  return saveGenericStructuredSpecSourceAction(
    RADIO_RECEIVER_PUBLICATION_CONFIG,
    formData,
  );
}
