import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import type {
  ComponentPublicationExecutionArguments,
} from "../provider-product-component-lifecycle";

export type ProviderProductComponentPublicationFormIntent =
  | "preview"
  | "publish";

export type ProviderProductComponentPublicationFormExecutionArguments<
  K extends AvailableComponentPublicationCategory,
> = Omit<ComponentPublicationExecutionArguments<K>, "clock">;

export type ParsedProviderProductComponentPublicationForm = {
  [K in AvailableComponentPublicationCategory]: Readonly<{
    category: K;
    intent: ProviderProductComponentPublicationFormIntent;
    confirmed: boolean;
    executionArguments:
      ProviderProductComponentPublicationFormExecutionArguments<K>;
  }>;
}[AvailableComponentPublicationCategory];

export type ParsedProviderProductComponentPublicationFormFor<
  K extends AvailableComponentPublicationCategory,
> = Extract<ParsedProviderProductComponentPublicationForm, { category: K }>;

