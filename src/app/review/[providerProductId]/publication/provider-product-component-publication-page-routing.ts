import type { ProviderProductReviewCategory } from "@/server/provider-product-review/provider-product-review-types";
import type {
  AvailableComponentPublicationCategory,
} from "@/server/component-publication-registry";

export function resolveProviderProductPublicationPageCategory(
  reviewedCategory: ProviderProductReviewCategory | null,
): AvailableComponentPublicationCategory | null {
  switch (reviewedCategory) {
    case "battery":
      return "battery";
    case "fpv-camera":
      return "fpv-camera";
    case "video-transmitter":
      return "video-transmitter";
    case "video-antenna":
      return "video-antenna";
    case "digital-vtx-system":
      return "digital-vtx-system";
    case "radio-receiver":
      return "radio-receiver";
    case "gps-module":
      return "gps-module";
    case "buzzer":
      return "buzzer";
    case "esc":
      return "esc";
    case "flight-controller":
      return "flight-controller";
    case "frame":
      return "frame";
    case "motor":
      return "motor";
    case "propeller":
      return "propeller";
    default:
      return null;
  }
}

export type ProviderProductPublicationPageRoute =
  | "fc-esc-stack"
  | "generic-battery"
  | "generic-fpv-camera"
  | "generic-video-transmitter"
  | "generic-video-antenna"
  | "generic-digital-vtx-system"
  | "generic-radio-receiver"
  | "generic-gps-module"
  | "generic-buzzer"
  | "generic-esc"
  | "generic-flight-controller"
  | "generic-frame"
  | "generic-motor"
  | "generic-propeller";

export function resolveProviderProductPublicationPageRoute(
  reviewedCategory: ProviderProductReviewCategory | null,
): ProviderProductPublicationPageRoute | null {
  if (reviewedCategory === "fc-esc-stack") {
    return "fc-esc-stack";
  }

  switch (resolveProviderProductPublicationPageCategory(reviewedCategory)) {
    case "battery":
      return "generic-battery";
    case "fpv-camera":
      return "generic-fpv-camera";
    case "video-transmitter":
      return "generic-video-transmitter";
    case "video-antenna":
      return "generic-video-antenna";
    case "digital-vtx-system":
      return "generic-digital-vtx-system";
    case "radio-receiver":
      return "generic-radio-receiver";
    case "gps-module":
      return "generic-gps-module";
    case "buzzer":
      return "generic-buzzer";
    case "esc":
      return "generic-esc";
    case "flight-controller":
      return "generic-flight-controller";
    case "frame":
      return "generic-frame";
    case "motor":
      return "generic-motor";
    case "propeller":
      return "generic-propeller";
    default:
      return null;
  }
}

export type ProviderProductPublicationAvailability =
  | Readonly<{ kind: "ready"; route: ProviderProductPublicationPageRoute }>
  | Readonly<{
      kind:
        | "not-approved"
        | "unsupported-category"
        | "source-missing"
        | "category-mismatch";
      message: string;
    }>;

export function resolveProviderProductPublicationAvailability({
  reviewStatus,
  reviewedCategory,
  structuredSource,
}: {
  reviewStatus: "pending" | "approved" | "rejected";
  reviewedCategory: ProviderProductReviewCategory | null;
  structuredSource: {
    category: ProviderProductReviewCategory;
    revision: number;
  } | null | undefined;
}): ProviderProductPublicationAvailability {
  if (reviewStatus !== "approved") {
    return {
      kind: "not-approved",
      message: "Le produit doit être approuvé avant de préparer sa publication.",
    };
  }

  const route = resolveProviderProductPublicationPageRoute(reviewedCategory);

  if (!route || !reviewedCategory) {
    return {
      kind: "unsupported-category",
      message: "La catégorie validée ne dispose pas d’un parcours de publication.",
    };
  }

  if (!structuredSource || structuredSource.revision < 1) {
    return {
      kind: "source-missing",
      message: "La source technique structurée est manquante ou ne possède pas de révision courante.",
    };
  }

  if (structuredSource.category !== reviewedCategory) {
    return {
      kind: "category-mismatch",
      message:
        "La catégorie validée ne correspond pas à la source technique. Corrigez la catégorie dans la fiche Review.",
    };
  }

  return { kind: "ready", route };
}

export function canRenderFramePublicationWithdrawal({
  publicationEnabled,
  withdrawalEnabled,
  publicationStatus,
  publicComponentId,
  publicComponentCategory,
}: Omit<
  CanRenderGenericPublicationWithdrawalInput,
  "category"
>) {
  return canRenderGenericPublicationWithdrawal({
    category: "frame",
    publicationEnabled,
    withdrawalEnabled,
    publicationStatus,
    publicComponentId,
    publicComponentCategory,
  });
}

export type GenericPublicationWithdrawalCategory =
  | "battery"
  | "esc"
  | "flight-controller"
  | "frame"
  | "motor"
  | "propeller";

type CanRenderGenericPublicationWithdrawalInput = Readonly<{
  category: GenericPublicationWithdrawalCategory;
  publicationEnabled: boolean;
  withdrawalEnabled: boolean;
  publicationStatus: "unpublished" | "published" | "withdrawn";
  publicComponentId: string | null;
  publicComponentCategory: string | null;
}>;

export function canRenderGenericPublicationWithdrawal({
  category,
  publicationEnabled,
  withdrawalEnabled,
  publicationStatus,
  publicComponentId,
  publicComponentCategory,
}: CanRenderGenericPublicationWithdrawalInput) {
  return (
    (category === "propeller" || publicationEnabled) &&
    withdrawalEnabled &&
    publicationStatus === "published" &&
    publicComponentId !== null &&
    publicComponentCategory === category
  );
}
