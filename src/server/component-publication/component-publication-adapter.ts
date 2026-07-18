import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  ComponentPublicationPublicCategory,
  ComponentPublicationPublicComponent,
  ComponentPublicationPublicComponentInsert,
  ComponentPublicationTransaction,
} from "./component-publication-types";

export type ComponentPublicationAdapter<
  TTransaction extends ComponentPublicationTransaction,
  TInput extends { providerProductId: string },
  TSource,
  TPrepared,
  TSpecifications,
  TResult,
> = {
  readonly category: BuilderComponentRouteSlug;

  loadSource(args: {
    transaction: TTransaction;
    providerProductId: string;
    input: TInput;
  }): Promise<TSource | null>;

  preparePublication(args: {
    source: TSource;
    input: TInput;
  }): TPrepared | Promise<TPrepared>;

  getSlug(prepared: TPrepared): string;

  getPublicCategory(args: {
    transaction: TTransaction;
  }): Promise<ComponentPublicationPublicCategory | null>;

  toPublicComponentInsert(args: {
    prepared: TPrepared;
    categoryId: string;
    now: Date;
  }): ComponentPublicationPublicComponentInsert<TSpecifications>;

  createPublicComponent(args: {
    transaction: TTransaction;
    input: ComponentPublicationPublicComponentInsert<TSpecifications>;
  }): Promise<ComponentPublicationPublicComponent<TSpecifications>>;

  getPublicationNote(args: {
    prepared: TPrepared;
    input: TInput;
  }): string | null;

  toPublicResult(args: {
    providerProductId: string;
    publicationId: string;
    publicComponent: ComponentPublicationPublicComponent<TSpecifications>;
    prepared: TPrepared;
    publicationChanged: boolean;
  }): TResult;
};
