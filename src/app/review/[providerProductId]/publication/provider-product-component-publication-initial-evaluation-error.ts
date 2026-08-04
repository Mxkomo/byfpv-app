import { FramePublicationError } from "../../../../server/frame-publication";
import { MotorPublicationError } from "../../../../server/motor-publication";
import { BatteryPublicationError } from "../../../../server/battery-publication/battery-publication-errors";
import { FpvCameraPublicationError } from "../../../../server/fpv-camera-publication/fpv-camera-publication-errors";
import { GenericPublicationError } from "../../../../server/generic-component-publication/generic-component-publication-errors";
import { EscPublicationError } from "../../../../server/esc-publication/esc-publication-errors";
import { FlightControllerPublicationError } from "../../../../server/flight-controller-publication/flight-controller-publication-errors";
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

export function resolveBatteryInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof BatteryPublicationError) {
    switch (error.code) {
      case "provider-product-not-found":
        return "not-found";
      case "invalid-input":
      case "unsupported-category":
      case "unsupported-version":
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

export function resolveFpvCameraInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof FpvCameraPublicationError) {
    switch (error.code) {
      case "provider-product-not-found":
        return "not-found";
      case "invalid-input":
      case "unsupported-category":
      case "unsupported-version":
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

export function resolveGenericInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof GenericPublicationError) {
    switch (error.code) {
      case "provider-product-not-found":
        return "not-found";
      case "invalid-input":
      case "unsupported-category":
      case "unsupported-version":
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

export function resolveEscInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof EscPublicationError) {
    switch (error.code) {
      case "provider-product-not-found":
        return "not-found";
      case "invalid-input":
      case "unsupported-category":
      case "unsupported-version":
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

export function resolveFlightControllerInitialPublicationEvaluationFailure(
  error: unknown,
): InitialComponentPublicationEvaluationFailure {
  if (error instanceof FlightControllerPublicationError) {
    switch (error.code) {
      case "provider-product-not-found":
        return "not-found";
      case "invalid-input":
      case "unsupported-category":
      case "unsupported-version":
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
