import {
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { withdrawPublishedBattery } from "../battery-publication-withdrawal/battery-publication-withdrawal";
import { withdrawPublishedEsc } from "../esc-publication-withdrawal/esc-publication-withdrawal";
import { withdrawPublishedFlightController } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal";
import { withdrawPublishedFrame } from "../frame-publication-withdrawal/frame-publication-withdrawal";
import { withdrawPublishedMotor } from "../motor-publication-withdrawal/motor-publication-withdrawal";
import { withdrawPublishedPropeller } from "../propeller-publication-withdrawal/propeller-publication-withdrawal";
import { ComponentPublicationWithdrawalRegistryError } from "./component-publication-withdrawal-registry-errors";
import type {
  AnyAvailableComponentPublicationWithdrawalDefinition,
  ComponentPublicationWithdrawalDefinition,
  ComponentPublicationWithdrawalRegistry,
} from "./component-publication-withdrawal-registry-types";

export const COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY: Readonly<ComponentPublicationWithdrawalRegistry> =
  Object.freeze({
    frame: {
      status: "available",
      category: "frame",
      withdraw: withdrawPublishedFrame,
    },
    propeller: {
      status: "available",
      category: "propeller",
      withdraw: withdrawPublishedPropeller,
    },
    motor: {
      status: "available",
      category: "motor",
      withdraw: withdrawPublishedMotor,
    },
    battery: {
      status: "available",
      category: "battery",
      withdraw: withdrawPublishedBattery,
    },
    esc: {
      status: "available",
      category: "esc",
      withdraw: withdrawPublishedEsc,
    },
    "flight-controller": {
      status: "available",
      category: "flight-controller",
      withdraw: withdrawPublishedFlightController,
    },
    "radio-receiver": {
      status: "unavailable",
      category: "radio-receiver",
      reason: "withdrawal-not-implemented",
    },
    "video-transmitter": {
      status: "unavailable",
      category: "video-transmitter",
      reason: "withdrawal-not-implemented",
    },
    "gps-module": {
      status: "unavailable",
      category: "gps-module",
      reason: "withdrawal-not-implemented",
    },
    buzzer: {
      status: "unavailable",
      category: "buzzer",
      reason: "withdrawal-not-implemented",
    },
    "fpv-camera": {
      status: "unavailable",
      category: "fpv-camera",
      reason: "withdrawal-not-implemented",
    },
    "video-antenna": {
      status: "unavailable",
      category: "video-antenna",
      reason: "withdrawal-not-implemented",
    },
    "digital-vtx-system": {
      status: "unavailable",
      category: "digital-vtx-system",
      reason: "withdrawal-not-implemented",
    },
  } satisfies ComponentPublicationWithdrawalRegistry);

export function getComponentPublicationWithdrawalDefinition<
  K extends BuilderComponentRouteSlug,
>(category: K): ComponentPublicationWithdrawalRegistry[K] {
  return COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY[category];
}

export function resolveComponentPublicationWithdrawalDefinition(
  value: unknown,
): ComponentPublicationWithdrawalDefinition {
  if (typeof value !== "string" || !isBuilderComponentRouteSlug(value)) {
    throw new ComponentPublicationWithdrawalRegistryError(
      "invalid-category",
      "Catégorie de retrait invalide.",
    );
  }

  return getComponentPublicationWithdrawalDefinition(value);
}

export function requireAvailableComponentPublicationWithdrawalDefinition(
  value: unknown,
): AnyAvailableComponentPublicationWithdrawalDefinition {
  const definition = resolveComponentPublicationWithdrawalDefinition(value);

  if (definition.status !== "available") {
    throw new ComponentPublicationWithdrawalRegistryError(
      "withdrawal-unavailable",
      "Retrait indisponible pour cette catégorie.",
    );
  }

  return definition;
}
