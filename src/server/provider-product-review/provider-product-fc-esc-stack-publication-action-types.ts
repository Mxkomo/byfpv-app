import type { FcEscStackPublicationDraft } from "../fc-esc-stack-publication/fc-esc-stack-publication-types";

export const PROVIDER_PRODUCT_FC_ESC_STACK_PUBLICATION_ACTION_ERROR_CODES = [
  "invalid-input",
  "preview-required",
  "publication-not-ready",
  "provider-product-not-found",
  "publication-target-conflict",
  "bundle-slug-conflict",
  "publication-already-withdrawn",
  "publication-failed",
] as const;

export type ProviderProductFcEscStackPublicationActionErrorCode =
  (typeof PROVIDER_PRODUCT_FC_ESC_STACK_PUBLICATION_ACTION_ERROR_CODES)[number];

export type ProviderProductFcEscStackPublicationActionIssue = Readonly<{
  field: string;
  code: string;
  message: string;
}>;

export type ParsedProviderProductFcEscStackPublicationActionInput =
  FcEscStackPublicationDraft;

export type ProviderProductFcEscStackPublicationActionResult =
  | Readonly<{
      ok: true;
      kind: "validated-preview";
      providerProductId: string;
      extractionId: string;
      structuredSourceRevision: number;
      slug: string;
    }>
  | Readonly<{
      ok: true;
      kind: "published";
      providerProductId: string;
      publicationId: string;
      publicBundleId: string;
      slug: string;
      publicationStatus: "published";
      changed: boolean;
    }>
  | Readonly<{
      ok: false;
      code: ProviderProductFcEscStackPublicationActionErrorCode;
      message: string;
      issues: readonly ProviderProductFcEscStackPublicationActionIssue[];
    }>;
