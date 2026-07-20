import { FramePublicationError } from "../../../../server/frame-publication";
import { MotorPublicationError } from "../../../../server/motor-publication";
import {
  ProviderPublicationDraftError,
  ProviderPublicationReadinessError,
} from "../../../../server/provider-publication-readiness";

export type InitialComponentPublicationEvaluationFailure =
  | "not-found"
  | "unavailable";

function isUnavailableDraftError(error: ProviderPublicationDraftError) {
  switch (error.code) {
    case "invalid-input":
    case "unsupported-category":
    case "unsupported-version":
      return true;
  }
}

export function resolveFrameInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof FramePublicationError) {
    switch (error.code) {
      case "provider-product-not-found":
        return "not-found";
      case "unsupported-category":
      case "invalid-database-data":
      case "repository-error":
        return "unavailable";
      default:
        throw error;
    }
  }

  if (
    error instanceof ProviderPublicationDraftError &&
    isUnavailableDraftError(error)
  ) {
    return "unavailable";
  }

  throw error;
}

export function resolvePropellerInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof ProviderPublicationReadinessError) {
    switch (error.code) {
      case "not-found":
        return "not-found";
      case "invalid-database-data":
      case "repository-error":
        return "unavailable";
      default:
        throw error;
    }
  }

  if (
    error instanceof ProviderPublicationDraftError &&
    isUnavailableDraftError(error)
  ) {
    return "unavailable";
  }

  throw error;
}

export function resolveMotorInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof MotorPublicationError) {
    switch (error.code) {
      case "provider-product-not-found":
        return "not-found";
      case "unsupported-category":
      case "invalid-database-data":
      case "repository-error":
        return "unavailable";
      default:
        throw error;
    }
  }

  if (
    error instanceof ProviderPublicationDraftError &&
    isUnavailableDraftError(error)
  ) {
    return "unavailable";
  }

  throw error;
}
