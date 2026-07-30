import type {
  FcEscStackPublicationWithdrawalReasonCode,
  WithdrawPublishedFcEscStackInput,
} from "../fc-esc-stack-publication-withdrawal/fc-esc-stack-publication-withdrawal-types";

export const PROVIDER_PRODUCT_FC_ESC_STACK_PUBLICATION_WITHDRAWAL_ACTION_ERROR_CODES = [
  "invalid-input",
  "provider-product-not-found",
  "publication-not-found",
  "publication-target-conflict",
  "publication-not-published",
  "public-bundle-not-found",
  "unsupported-bundle-type",
  "invalid-publication-state",
  "invalid-bundle-state",
  "withdrawal-failed",
] as const;

export type ProviderProductFcEscStackPublicationWithdrawalActionErrorCode =
  (typeof PROVIDER_PRODUCT_FC_ESC_STACK_PUBLICATION_WITHDRAWAL_ACTION_ERROR_CODES)[number];

export type ProviderProductFcEscStackPublicationWithdrawalActionIssue = Readonly<{
  field: string;
  code: string;
  message: string;
}>;

export type ParsedProviderProductFcEscStackPublicationWithdrawalActionInput =
  WithdrawPublishedFcEscStackInput;

export type ProviderProductFcEscStackPublicationWithdrawalActionResult =
  | Readonly<{
      ok: true;
      providerProductId: string;
      publicationId: string;
      publicBundleId: string;
      bundleType: "fc-esc-stack";
      publicationStatus: "withdrawn";
      bundleCatalogStatus: "withdrawn";
      reasonCode: FcEscStackPublicationWithdrawalReasonCode;
      withdrawnAt: string;
      changed: boolean;
    }>
  | Readonly<{
      ok: false;
      code: ProviderProductFcEscStackPublicationWithdrawalActionErrorCode;
      message: string;
      issues: readonly ProviderProductFcEscStackPublicationWithdrawalActionIssue[];
    }>;
