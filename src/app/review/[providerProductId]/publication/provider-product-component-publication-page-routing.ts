import type {
  BuilderComponentRouteSlug,
} from "@/features/builder/builder-component-routes";
import type {
  AvailableComponentPublicationCategory,
} from "@/server/component-publication-registry";

export function resolveProviderProductPublicationPageCategory(
  reviewedCategory: BuilderComponentRouteSlug | null,
): AvailableComponentPublicationCategory | null {
  switch (reviewedCategory) {
    case "battery":
      return "battery";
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
  | "generic-battery"
  | "generic-esc"
  | "generic-flight-controller"
  | "generic-frame"
  | "generic-motor"
  | "generic-propeller";

export function resolveProviderProductPublicationPageRoute(
  reviewedCategory: BuilderComponentRouteSlug | null,
): ProviderProductPublicationPageRoute | null {
  switch (resolveProviderProductPublicationPageCategory(reviewedCategory)) {
    case "battery":
      return "generic-battery";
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
