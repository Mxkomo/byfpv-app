import type {
  AvailableComponentPublicationCategory,
} from "../../server/component-publication-registry";
import type {
  ProviderProductComponentPublicationActionErrorCode,
  ProviderProductComponentPublicationActionIssue,
  ProviderProductComponentPublicationPreviewActionState,
  ProviderProductComponentPublishedActionState,
} from "../../server/provider-product-component-publication-action";

export type ProviderProductComponentPublicationHiddenPresentation =
  Readonly<{
    kind: "hidden";
  }>;

export type ProviderProductComponentPublicationPreviewPresentation = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    kind: "preview";
    category: K;
    title: string;
    message: string;
    parsedForm: Extract<
      ProviderProductComponentPublicationPreviewActionState,
      { category: K }
    >["parsedForm"];
  }>;
}[AvailableComponentPublicationCategory];

export type ProviderProductComponentPublicationPublishedPresentation = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    kind: "published";
    category: K;
    title: string;
    message: string;
    publicHref: string | null;
    result: Extract<
      ProviderProductComponentPublishedActionState,
      { category: K }
    >["result"];
  }>;
}[AvailableComponentPublicationCategory];

export type ProviderProductComponentPublicationErrorPresentation =
  Readonly<{
    kind: "error";
    category?: AvailableComponentPublicationCategory;
    title: string;
    message: string;
    code: ProviderProductComponentPublicationActionErrorCode;
    issues: readonly ProviderProductComponentPublicationActionIssue[];
  }>;

export type ProviderProductComponentPublicationPresentation =
  | ProviderProductComponentPublicationHiddenPresentation
  | ProviderProductComponentPublicationPreviewPresentation
  | ProviderProductComponentPublicationPublishedPresentation
  | ProviderProductComponentPublicationErrorPresentation;

