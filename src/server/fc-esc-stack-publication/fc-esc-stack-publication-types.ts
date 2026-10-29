import type {
  IntegratedRadioReceiverSpecifications,
  IntegratedVideoTransmitterSpecifications,
} from "../../features/catalog/aio-integrated-specifications";
import type {
  ComponentBundleIntegrationMode,
  ComponentBundleItemForRole,
  ComponentBundleItemRole,
  ComponentBundleType,
  FcEscStackBundle,
} from "../../features/catalog/component-bundle";

export const FC_ESC_STACK_PUBLICATION_BLOCKER_CODES = [
  "missing-provider-product-id",
  "invalid-bundle-type",
  "invalid-integration-mode",
  "missing-brand",
  "missing-model",
  "missing-slug",
  "missing-mount-pattern",
  "invalid-connection",
  "invalid-total-weight",
  "invalid-stack-height",
  "missing-flight-controller",
  "missing-esc",
  "invalid-member-role",
  "duplicate-member-role",
  "invalid-flight-controller-specifications",
  "invalid-esc-specifications",
  "mount-pattern-mismatch",
  "battery-range-mismatch",
  "insufficient-motor-outputs",
  "integrated-item-on-two-board-stack",
  "invalid-integrated-radio-receiver-specifications",
  "invalid-integrated-video-transmitter-specifications",
] as const;

export const FC_ESC_STACK_PUBLICATION_WARNING_CODES = [
  "missing-description",
  "missing-image",
  "missing-stack-height",
] as const;

export const FC_ESC_STACK_PUBLICATION_QUALITY_VERSION =
  "fc-esc-stack-quality-v1" as const;

export type FcEscStackPublicationBlockerCode =
  (typeof FC_ESC_STACK_PUBLICATION_BLOCKER_CODES)[number];

export type FcEscStackPublicationWarningCode =
  (typeof FC_ESC_STACK_PUBLICATION_WARNING_CODES)[number];

export type FcEscStackPublicationIssueDetail = string | number | boolean | null;

export type FcEscStackPublicationDraftItem = Readonly<{
  role: ComponentBundleItemRole | string;
  specifications: unknown;
}>;

export type FcEscStackPublicationDraft = Readonly<{
  providerProductId: string;
  bundleType: string;
  integrationMode: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  mountPatternMm: string;
  fcEscConnection: string;
  stackHeightMm: number | null;
  totalWeightGrams: number;
  items: readonly FcEscStackPublicationDraftItem[];
}>;

type PublishableFcEscStackItem<
  TRole extends "flight-controller" | "esc",
> = Readonly<
  Pick<ComponentBundleItemForRole<TRole>, "role" | "specifications">
>;

type FcEscStackBundleCreationFields = Pick<
  FcEscStackBundle,
  | "bundleType"
  | "integrationMode"
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl"
  | "mountPatternMm"
  | "fcEscConnection"
  | "stackHeightMm"
  | "totalWeightGrams"
>;

export type PublishableFcEscStack = Readonly<
  FcEscStackBundleCreationFields & {
    bundleType: Extract<ComponentBundleType, "fc-esc-stack">;
    integrationMode: ComponentBundleIntegrationMode;
    catalogStatus: "active";
    withdrawnAt: null;
    items: Readonly<{
      flightController: PublishableFcEscStackItem<"flight-controller">;
      esc: PublishableFcEscStackItem<"esc">;
      // Whoop AIO only: the receiver and VTX soldered on the board.
      radioReceiver?: Readonly<{
        role: "radio-receiver";
        specifications: IntegratedRadioReceiverSpecifications;
      }>;
      videoTransmitter?: Readonly<{
        role: "video-transmitter";
        specifications: IntegratedVideoTransmitterSpecifications;
      }>;
    }>;
  }
>;

export type FcEscStackPublicationBlocker = Readonly<{
  code: FcEscStackPublicationBlockerCode;
  severity: "blocking";
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, FcEscStackPublicationIssueDetail>>;
  fingerprint: null;
}>;

export type FcEscStackPublicationWarning = Readonly<{
  code: FcEscStackPublicationWarningCode;
  severity: "warning";
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, FcEscStackPublicationIssueDetail>>;
  fingerprint: string;
}>;

export type FcEscStackPublicationReadiness =
  | Readonly<{
      ready: false;
      blockers: readonly FcEscStackPublicationBlocker[];
      publishable: null;
    }>
  | Readonly<{
      ready: true;
      blockers: readonly [];
      publishable: PublishableFcEscStack;
    }>;

export type FcEscStackPublicationQuality = Readonly<{
  version: typeof FC_ESC_STACK_PUBLICATION_QUALITY_VERSION;
  blockers: readonly FcEscStackPublicationBlocker[];
  warnings: readonly FcEscStackPublicationWarning[];
  canProceedToPublicationValidation: boolean;
}>;

export type FcEscStackPublicationPreparation = Readonly<{
  readiness: FcEscStackPublicationReadiness;
  quality: FcEscStackPublicationQuality;
}>;
