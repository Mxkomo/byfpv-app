import "server-only";

import postgres, {
  type JSONValue,
  type Sql,
  type TransactionSql,
} from "postgres";
import type {
  BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { isMarketCountryCode } from "../../lib/market/market-context";
import { getMarketCurrencyCode } from "../../lib/market/market-currency";
import type {
  ProductIngestionDatabaseConfig,
} from "../product-ingestion/database-config";
import { changeProviderProductPublication } from "../provider-product-publication";
import { createPostgresProviderProductPublicationTransactionRepository } from "../provider-product-publication/postgres-provider-product-publication-repository";
import { PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES } from "../provider-market-offers/provider-market-offer-types";
import type {
  ComponentPublicationRepository,
  ComponentPublicationTransaction,
} from "./component-publication-types";
import {
  isComponentPublicationComponentsSlugUniqueViolation,
  toComponentPublicationCategoryFromPostgresRow,
  toComponentPublicationComponentFromPostgresRow,
  toComponentPublicationSlugConflictFromPostgresRow,
} from "./postgres-component-publication-mappers";
import type {
  ComponentPublicationCategoryRow,
  ComponentPublicationComponentRow,
  ComponentPublicationSlugConflictRow,
  PostgresComponentPublicationRepositoryConfiguration,
  PostgresComponentPublicationTransaction,
} from "./postgres-component-publication-types";
import {
  createPostgresComponentPublicationSourceReader,
} from "./postgres-component-publication-source-reader";

function toSafeRepositoryError(
  error: unknown,
  message: string,
  configuration: {
    errors: {
      toSafeError(error: unknown, message: string): Error;
    };
  },
) {
  return configuration.errors.toSafeError(error, message);
}

type ComponentMarketOfferSourceRow = Readonly<{
  provider: unknown;
  external_product_id: unknown;
  offer_scope: unknown;
  provider_variant_id: unknown;
  country_code: unknown;
  availability_status: unknown;
  price_amount: unknown;
  price_currency: unknown;
  product_url: unknown;
  affiliate_url: unknown;
  current_observed_at: unknown;
}>;

function parseComponentMarketOfferSource(
  row: ComponentMarketOfferSourceRow,
  invalid: () => Error,
) {
  const countryCode = row.country_code;
  const availabilityStatus = row.availability_status;
  const amount = row.price_amount;
  const currency = row.price_currency;

  if (
    typeof row.provider !== "string" ||
    row.provider.trim() === "" ||
    typeof row.external_product_id !== "string" ||
    row.external_product_id.trim() === "" ||
    !(
      (row.offer_scope === "listing" && row.provider_variant_id === null) ||
      (row.offer_scope === "variant" &&
        typeof row.provider_variant_id === "string" &&
        row.provider_variant_id.trim() !== "")
    ) ||
    !isMarketCountryCode(countryCode) ||
    typeof availabilityStatus !== "string" ||
    !PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES.includes(
      availabilityStatus as (typeof PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES)[number],
    ) ||
    !(
      (amount === null && currency === null) ||
      (typeof amount === "string" &&
        /^(0|[1-9]\d*)(?:\.\d{1,2})?$/.test(amount) &&
        currency === getMarketCurrencyCode(countryCode))
    ) ||
    (row.product_url !== null && typeof row.product_url !== "string") ||
    (row.affiliate_url !== null && typeof row.affiliate_url !== "string") ||
    !(row.current_observed_at instanceof Date) ||
    Number.isNaN(row.current_observed_at.getTime())
  ) {
    throw invalid();
  }

  return {
    provider: row.provider,
    externalProductId: row.external_product_id,
    offerScope: row.offer_scope,
    providerVariantId: row.provider_variant_id as string | null,
    countryCode,
    availabilityStatus,
    amount: amount as string | null,
    currency: currency as string | null,
    productUrl: row.product_url as string | null,
    affiliateUrl: row.affiliate_url as string | null,
    currentObservedAt: row.current_observed_at,
  };
}

function createPostgresComponentPublicationTransactionContext<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
  TTransaction extends ComponentPublicationTransaction,
>({
  transaction,
  configuration,
}: {
  transaction: TransactionSql;
  configuration: PostgresComponentPublicationRepositoryConfiguration<
    TCategory,
    TSpecifications,
    TTransaction
  >;
}): TTransaction {
  const publicationRepository =
    createPostgresProviderProductPublicationTransactionRepository({
      transaction,
    });
  const { errors, messages } = configuration;
  const sourceReader = createPostgresComponentPublicationSourceReader({
    sql: transaction,
    errors,
    messages,
  });

  const commonTransaction: PostgresComponentPublicationTransaction<
    TCategory,
    TSpecifications
  > = {
    publicationRepository,

    async lockProviderProductForPublication(input) {
      try {
        const rows = (await transaction`
          select id
          from private.provider_products
          where id = ${input.providerProductId}
          for update
        `) as Array<{ id: unknown }>;

        return rows.length === 1;
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.lockProviderProduct,
          configuration,
        );
      }
    },

    async getStructuredSpecSourceEvent(input) {
      try {
        const rows = (await transaction`
          select event.id, source.revision
          from private.provider_product_structured_spec_sources source
          join private.provider_product_structured_spec_source_events event
            on event.structured_spec_source_id = source.id
            and event.revision = source.revision
            and event.provider_product_id = source.provider_product_id
            and event.category = source.category
          where source.provider_product_id = ${input.providerProductId}
            and source.category = ${input.category}
          limit 1
          for share of source, event
        `) as Array<{ id: unknown; revision: unknown }>;
        const event = rows[0];

        return typeof event?.id === "string" &&
          event.id.trim() &&
          typeof event.revision === "number" &&
          Number.isSafeInteger(event.revision) &&
          event.revision > 0
          ? { id: event.id, revision: event.revision }
          : null;
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.readSource,
          configuration,
        );
      }
    },

    async attachStructuredSpecSourceEvent(input) {
      try {
        const rows = (await transaction`
          update private.provider_product_publications
          set structured_spec_source_event_id =
            ${input.structuredSpecSourceEventId}
          where id = ${input.publicationId}
            and provider_product_id = ${input.providerProductId}
            and structured_spec_source_event_id is null
          returning id
        `) as Array<{ id: unknown }>;

        return rows.length === 1;
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.readSource,
          configuration,
        );
      }
    },

    async getProviderProductPublicationSource(input) {
      try {
        return await sourceReader.getProviderProductPublicationSource(input);
      } catch (error) {
        throw toSafeRepositoryError(error, messages.readSource, configuration);
      }
    },

    getPublicationByProviderProductId(input) {
      return publicationRepository.getPublicationByProviderProductId(input);
    },

    async getPublicCategoryBySlug(input) {
      let rows: ComponentPublicationCategoryRow[];

      try {
        rows = (await transaction`
          select id, slug
          from public.component_categories
          where slug = ${input.slug}
          limit 1
        `) as ComponentPublicationCategoryRow[];
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.readCategory,
          configuration,
        );
      }

      return rows[0]
        ? toComponentPublicationCategoryFromPostgresRow({
            row: rows[0],
            expectedCategory: configuration.category,
            errors,
            messages,
          })
        : null;
    },

    async findPublicComponentSlugConflict(input) {
      let rows: ComponentPublicationSlugConflictRow[];

      try {
        rows = (await transaction`
          select id, slug
          from public.components
          where slug = ${input.slug}
          limit 1
        `) as ComponentPublicationSlugConflictRow[];
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.readSlugConflict,
          configuration,
        );
      }

      return rows[0]
        ? toComponentPublicationSlugConflictFromPostgresRow({
            row: rows[0],
            errors,
            messages,
          })
        : null;
    },

    async createPublicComponent(input) {
      let rows: ComponentPublicationComponentRow[];

      try {
        rows = (await transaction`
          insert into public.components (
            category_id,
            brand,
            model,
            slug,
            description,
            image_url,
            specifications,
            price_cents,
            catalog_status,
            withdrawn_at,
            created_at,
            updated_at
          )
          values (
            ${input.categoryId},
            ${input.brand},
            ${input.model},
            ${input.slug},
            ${input.description},
            ${input.imageUrl},
            ${transaction.json(input.specifications)},
            ${input.priceCents},
            ${input.catalogStatus},
            ${input.withdrawnAt},
            ${input.createdAt},
            ${input.createdAt}
          )
          returning
            id,
            category_id,
            brand,
            model,
            slug,
            description,
            image_url,
            specifications,
            price_cents,
            catalog_status,
            withdrawn_at
        `) as ComponentPublicationComponentRow[];
      } catch (error) {
        if (isComponentPublicationComponentsSlugUniqueViolation(error)) {
          throw errors.slugConflict();
        }

        throw toSafeRepositoryError(
          error,
          messages.createComponent,
          configuration,
        );
      }

      const row = rows[0];

      if (!row) {
        throw errors.componentInsertFailed();
      }

      return toComponentPublicationComponentFromPostgresRow({
        row,
        parsePublicSpecifications: configuration.parsePublicSpecifications,
        errors,
        messages,
      });
    },

    publishProviderProduct(input) {
      return changeProviderProductPublication({
        repository: publicationRepository,
        providerProductId: input.providerProductId,
        nextStatus: "published",
        publicComponentId: input.publicComponentId,
        note: input.note,
        clock: { now: () => input.publishedAt },
      });
    },

    async publishComponentMarketOffers(input) {
      const invalid = () =>
        errors.invalidDatabaseData(
          "L’offre de marché du composant est invalide.",
        );
      let sourceRows: ComponentMarketOfferSourceRow[];

      try {
        sourceRows = (await transaction`
          select
            product.provider,
            product.external_product_id,
            offer.offer_scope,
            offer.provider_variant_id,
            offer.country_code,
            offer.availability_status,
            offer.price_amount,
            offer.price_currency,
            offer.product_url,
            offer.affiliate_url,
            offer.current_observed_at
          from private.provider_product_market_offers offer
          join private.provider_products product
            on product.id = offer.provider_product_id
          where offer.provider_product_id = ${input.providerProductId}
          order by offer.country_code
        `) as ComponentMarketOfferSourceRow[];
      } catch (error) {
        throw toSafeRepositoryError(
          error,
          messages.readSource,
          configuration,
        );
      }

      for (const sourceRow of sourceRows) {
        const offer = parseComponentMarketOfferSource(sourceRow, invalid);
        let rows: Array<{ id: unknown }>;

        try {
          rows = (await transaction`
            insert into public.component_market_offers (
              public_component_id,
              provider,
              external_product_id,
              offer_scope,
              provider_variant_id,
              country_code,
              availability_status,
              price_amount,
              price_currency,
              product_url,
              affiliate_url,
              current_observed_at,
              published_at,
              created_at,
              updated_at
            )
            values (
              ${input.publicComponentId},
              ${offer.provider},
              ${offer.externalProductId},
              ${offer.offerScope},
              ${offer.providerVariantId},
              ${offer.countryCode},
              ${offer.availabilityStatus},
              ${offer.amount},
              ${offer.currency},
              ${offer.productUrl},
              ${offer.affiliateUrl},
              ${offer.currentObservedAt},
              ${input.publishedAt},
              ${input.publishedAt},
              ${input.publishedAt}
            )
            on conflict (public_component_id, external_product_id, country_code)
            do update set
              price_amount = excluded.price_amount,
              affiliate_url = excluded.affiliate_url,
              current_observed_at = excluded.current_observed_at
            returning id
          `) as Array<{ id: unknown }>;
        } catch (error) {
          throw toSafeRepositoryError(
            error,
            messages.createComponent,
            configuration,
          );
        }

        if (typeof rows[0]?.id !== "string") {
          throw invalid();
        }
      }
    },
  };

  return configuration.createCategoryTransaction({
    transaction,
    commonTransaction,
  });
}

export async function runPostgresComponentPublicationTransaction<
  T,
  TTransaction,
>({
  sql,
  createTransactionContext,
  operation,
  toSafeError,
}: {
  sql: Sql;
  createTransactionContext(transaction: TransactionSql): TTransaction;
  operation(transaction: TTransaction): Promise<T>;
  toSafeError(error: unknown): Error;
}) {
  try {
    return (await sql.begin(async (transaction) =>
      operation(createTransactionContext(transaction)),
    )) as T;
  } catch (error) {
    throw toSafeError(error);
  }
}

export async function runPostgresComponentPublicationTransactionBound<
  T,
  TTransaction,
>({
  transaction,
  createTransactionContext,
  operation,
  toSafeError,
}: {
  transaction: TransactionSql;
  createTransactionContext(transaction: TransactionSql): TTransaction;
  operation(transaction: TTransaction): Promise<T>;
  toSafeError(error: unknown): Error;
}) {
  try {
    return await operation(createTransactionContext(transaction));
  } catch (error) {
    throw toSafeError(error);
  }
}

export function createPostgresComponentPublicationRepository<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
  TTransaction extends ComponentPublicationTransaction,
>({
  config,
  configuration,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  configuration: PostgresComponentPublicationRepositoryConfiguration<
    TCategory,
    TSpecifications,
    TTransaction
  >;
  sql?: Sql;
}): ComponentPublicationRepository<TTransaction> {
  return {
    withTransaction(operation) {
      return runPostgresComponentPublicationTransaction({
        sql,
        createTransactionContext: (transaction) =>
          createPostgresComponentPublicationTransactionContext({
            transaction,
            configuration,
          }),
        operation,
        toSafeError: (error) =>
          toSafeRepositoryError(
            error,
            configuration.messages.transaction,
            configuration,
          ),
      });
    },
  };
}

export function createPostgresComponentPublicationTransactionRepository<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
  TTransaction extends ComponentPublicationTransaction,
>({
  transaction,
  configuration,
}: {
  transaction: TransactionSql;
  configuration: PostgresComponentPublicationRepositoryConfiguration<
    TCategory,
    TSpecifications,
    TTransaction
  >;
}): ComponentPublicationRepository<TTransaction> {
  return {
    withTransaction(operation) {
      return runPostgresComponentPublicationTransactionBound({
        transaction,
        createTransactionContext: (currentTransaction) =>
          createPostgresComponentPublicationTransactionContext({
            transaction: currentTransaction,
            configuration,
          }),
        operation,
        toSafeError: (error) =>
          toSafeRepositoryError(
            error,
            configuration.messages.transaction,
            configuration,
          ),
      });
    },
  };
}
