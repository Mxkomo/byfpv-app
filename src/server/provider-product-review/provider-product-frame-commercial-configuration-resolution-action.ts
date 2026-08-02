"use server";

import { revalidatePath } from "next/cache";
import {
  FRAME_COMMERCIAL_CONFIGURATION_RESOLUTION_ORIGIN,
  FrameCommercialConfigurationResolutionError,
  isFrameCommercialConfiguration,
} from "../frame-commercial-configuration-resolution";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

export type SaveFrameCommercialConfigurationResolutionActionResult =
  | Readonly<{
      ok: true;
      changed: boolean;
      revision: number;
      selectedConfiguration: "dc" | "wide-x";
    }>
  | Readonly<{
      ok: false;
      code:
        | "invalid-input"
        | "confirmation-required"
        | "stale-snapshot"
        | "stale-resolution"
        | "no-commercial-ambiguity"
        | "invalid-selection"
        | "unavailable";
      message: string;
    }>;

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function expectedRevision(formData: FormData) {
  const value = text(formData, "expectedResolutionRevision");
  if (!value) return null;
  const revision = Number(value);
  return Number.isInteger(revision) && revision > 0 ? revision : Number.NaN;
}

function failure(
  code: Extract<
    SaveFrameCommercialConfigurationResolutionActionResult,
    { ok: false }
  >["code"],
  message: string,
): SaveFrameCommercialConfigurationResolutionActionResult {
  return Object.freeze({ ok: false, code, message });
}

export async function saveFrameCommercialConfigurationResolutionAction(
  formData: FormData,
): Promise<SaveFrameCommercialConfigurationResolutionActionResult> {
  const providerProductId = text(formData, "providerProductId");
  const selectedConfiguration = text(formData, "selectedConfiguration");
  const expectedSourceSnapshotId = text(
    formData,
    "expectedSourceSnapshotId",
  );
  const revision = expectedRevision(formData);

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      providerProductId,
    ) ||
    !expectedSourceSnapshotId ||
    Number.isNaN(revision) ||
    !isFrameCommercialConfiguration(selectedConfiguration)
  ) {
    return failure("invalid-input", "La résolution commerciale est invalide.");
  }
  if (formData.get("confirmFrameCommercialConfiguration") !== "true") {
    return failure(
      "confirmation-required",
      "Confirmez explicitement la configuration commerciale sélectionnée.",
    );
  }

  try {
    const result = await getProviderProductReviewRuntime()
      .frameCommercialConfigurationResolutionRepository.saveResolution({
        providerProductId,
        selectedConfiguration,
        expectedSourceSnapshotId,
        expectedResolutionRevision: revision,
        createdBy: FRAME_COMMERCIAL_CONFIGURATION_RESOLUTION_ORIGIN,
        resolvedAt: new Date(),
      });

    revalidatePath(`/review/${providerProductId}`);

    return Object.freeze({
      ok: true,
      changed: result.changed,
      revision: result.resolution.revision,
      selectedConfiguration: result.resolution.selectedConfiguration,
    });
  } catch (error) {
    if (
      error instanceof FrameCommercialConfigurationResolutionError &&
      error.code !== "repository-error"
    ) {
      return failure(error.code, error.message);
    }

    return failure(
      "unavailable",
      "La résolution commerciale Frame est indisponible pour le moment.",
    );
  }
}
