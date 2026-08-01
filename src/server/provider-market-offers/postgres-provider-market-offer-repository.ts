import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  ProviderMarketOfferError,
  toSafeProviderMarketOfferRepositoryError,
} from "./provider-market-offer-errors";
import type {
  NormalizedProviderMarketOfferObservationInput,
  ProviderMarketOffer,
  ProviderMarketOfferObservation,
  ProviderMarketOfferRepository,
  ProviderMarketOfferObservationResult,
  ProviderMarketOfferPrice,
  ProviderMarketOfferScope,
  ProviderMarketOfferTarget,
} from "./provider-market-offer-types";

type OfferRow = {
  id: string;
  provider_product_id: string;
  offer_scope: ProviderMarketOfferScope;
  provider_variant_id: string | null;
  country_code: ProviderMarketOffer["countryCode"];
  availability_status: ProviderMarketOffer["availabilityStatus"];
  price_amount: string | null;
  price_currency: string | null;
  product_url: string | null;
  affiliate_url: string | null;
  source_snapshot_id: string | null;
  content_hash: string;
  current_observed_at: Date;
  first_seen_at: Date;
  last_seen_at: Date;
  created_at: Date;
  updated_at: Date;
};

type ObservationRow = {
  id: string;
  market_offer_id: string;
  offer_scope: ProviderMarketOfferScope;
  provider_variant_id: string | null;
  availability_status: ProviderMarketOffer["availabilityStatus"];
  price_amount: string | null;
  price_currency: string | null;
  product_url: string | null;
  affiliate_url: string | null;
  source_snapshot_id: string | null;
  content_hash: string;
  observed_at: Date;
  created_at: Date;
};

type QueryExecutor = Sql | TransactionSql;

function toPrice({
  amount,
  currency,
}: {
  amount: string | null;
  currency: string | null;
}): ProviderMarketOfferPrice | null {
  return amount && currency ? { amount, currency } : null;
}

function toTarget(row: {
  offer_scope: ProviderMarketOfferScope;
  provider_variant_id: string | null;
}): ProviderMarketOfferTarget {
  if (row.offer_scope === "listing" && row.provider_variant_id === null) {
    return { scope: "listing", providerVariantId: null };
  }

  if (row.offer_scope === "variant" && row.provider_variant_id) {
    return { scope: "variant", providerVariantId: row.provider_variant_id };
  }

  throw new ProviderMarketOfferError(
    "repository-error",
    "Scope d’offre fournisseur incohérent.",
  );
}

function toOffer(row: OfferRow): ProviderMarketOffer {
  return {
    ...toTarget(row),
    id: row.id,
    providerProductId: row.provider_product_id,
    countryCode: row.country_code,
    availabilityStatus: row.availability_status,
    price: toPrice({
      amount: row.price_amount,
      currency: row.price_currency,
    }),
    productUrl: row.product_url,
    affiliateUrl: row.affiliate_url,
    sourceSnapshotId: row.source_snapshot_id,
    contentHash: row.content_hash,
    currentObservedAt: row.current_observed_at,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toObservation(row: ObservationRow): ProviderMarketOfferObservation {
  return {
    ...toTarget(row),
    id: row.id,
    marketOfferId: row.market_offer_id,
    availabilityStatus: row.availability_status,
    price: toPrice({
      amount: row.price_amount,
      currency: row.price_currency,
    }),
    productUrl: row.product_url,
    affiliateUrl: row.affiliate_url,
    sourceSnapshotId: row.source_snapshot_id,
    contentHash: row.content_hash,
    observedAt: row.observed_at,
    createdAt: row.created_at,
  };
}

function getRequiredOfferRow(rows: OfferRow[], message: string) {
  const row = rows[0];

  if (!row) {
    throw new ProviderMarketOfferError("repository-error", message);
  }

  return row;
}

function getRequiredObservationId(rows: Array<{ id: string }>, message: string) {
  const id = rows[0]?.id;

  if (!id) {
    throw new ProviderMarketOfferError("repository-error", message);
  }

  return id;
}

function assertObservationIsNotOlderThanCurrent({
  observedAt,
  currentObservedAt,
}: {
  observedAt: Date;
  currentObservedAt: Date;
}) {
  if (observedAt.getTime() < currentObservedAt.getTime()) {
    throw new ProviderMarketOfferError(
      "invalid-input",
      "Observation d’offre fournisseur plus ancienne que l’état courant.",
    );
  }
}

async function insertObservation({
  transaction,
  offerId,
  input,
}: {
  transaction: TransactionSql;
  offerId: string;
  input: NormalizedProviderMarketOfferObservationInput;
}) {
  const rows = (await transaction`
    insert into private.provider_product_market_offer_observations (
      market_offer_id,
      availability_status,
      price_amount,
      price_currency,
      product_url,
      affiliate_url,
      source_snapshot_id,
      content_hash,
      observed_at,
      created_at
    )
    values (
      ${offerId},
      ${input.availabilityStatus},
      ${input.price?.amount ?? null},
      ${input.price?.currency ?? null},
      ${input.productUrl},
      ${input.affiliateUrl},
      ${input.sourceSnapshotId},
      ${input.contentHash},
      ${input.observedAt},
      ${input.observedAt}
    )
    returning id
  `) as Array<{ id: string }>;

  return getRequiredObservationId(
    rows,
    "Création de l’observation d’offre fournisseur impossible.",
  );
}

async function recordProviderMarketOfferObservationInTransaction(
  transaction: TransactionSql,
  input: NormalizedProviderMarketOfferObservationInput,
): Promise<ProviderMarketOfferObservationResult> {
  const insertedRows = (await transaction`
    insert into private.provider_product_market_offers (
      provider_product_id,
      offer_scope,
      provider_variant_id,
      country_code,
      availability_status,
      price_amount,
      price_currency,
      product_url,
      affiliate_url,
      source_snapshot_id,
      content_hash,
      current_observed_at,
      first_seen_at,
      last_seen_at,
      created_at,
      updated_at
    )
    values (
      ${input.providerProductId},
      ${input.scope},
      ${input.providerVariantId},
      ${input.countryCode},
      ${input.availabilityStatus},
      ${input.price?.amount ?? null},
      ${input.price?.currency ?? null},
      ${input.productUrl},
      ${input.affiliateUrl},
      ${input.sourceSnapshotId},
      ${input.contentHash},
      ${input.observedAt},
      ${input.observedAt},
      ${input.observedAt},
      ${input.observedAt},
      ${input.observedAt}
    )
    on conflict do nothing
    returning
      id,
      provider_product_id,
      offer_scope,
      provider_variant_id,
      country_code,
      availability_status,
      price_amount,
      price_currency,
      product_url,
      affiliate_url,
      source_snapshot_id,
      content_hash,
      current_observed_at,
      first_seen_at,
      last_seen_at,
      created_at,
      updated_at
  `) as OfferRow[];
  const inserted = insertedRows[0];

  if (inserted) {
    const observationId = await insertObservation({
      transaction,
      offerId: inserted.id,
      input,
    });

    return {
      offer: toOffer(inserted),
      created: true,
      changed: true,
      observationId,
    };
  }

  const existingRows = (await transaction`
    select
      id,
      provider_product_id,
      offer_scope,
      provider_variant_id,
      country_code,
      availability_status,
      price_amount,
      price_currency,
      product_url,
      affiliate_url,
      source_snapshot_id,
      content_hash,
      current_observed_at,
      first_seen_at,
      last_seen_at,
      created_at,
      updated_at
    from private.provider_product_market_offers
    where provider_product_id = ${input.providerProductId}
      and country_code = ${input.countryCode}
      and offer_scope = ${input.scope}
      and provider_variant_id is not distinct from ${input.providerVariantId}
    for update
  `) as OfferRow[];
  const existing = getRequiredOfferRow(
    existingRows,
    "Lecture de l’offre fournisseur verrouillée impossible.",
  );

  assertObservationIsNotOlderThanCurrent({
    observedAt: input.observedAt,
    currentObservedAt: existing.current_observed_at,
  });

  if (existing.content_hash === input.contentHash) {
    const updatedRows = (await transaction`
      update private.provider_product_market_offers
      set
        current_observed_at = ${input.observedAt},
        last_seen_at = ${input.observedAt},
        updated_at = ${input.observedAt}
      where id = ${existing.id}
      returning
        id,
        provider_product_id,
        offer_scope,
        provider_variant_id,
        country_code,
        availability_status,
        price_amount,
        price_currency,
        product_url,
        affiliate_url,
        source_snapshot_id,
        content_hash,
        current_observed_at,
        first_seen_at,
        last_seen_at,
        created_at,
        updated_at
    `) as OfferRow[];

    return {
      offer: toOffer(
        getRequiredOfferRow(
          updatedRows,
          "Mise à jour des timestamps d’offre fournisseur impossible.",
        ),
      ),
      created: false,
      changed: false,
      observationId: null,
    };
  }

  const observationId = await insertObservation({
    transaction,
    offerId: existing.id,
    input,
  });
  const updatedRows = (await transaction`
    update private.provider_product_market_offers
    set
      availability_status = ${input.availabilityStatus},
      price_amount = ${input.price?.amount ?? null},
      price_currency = ${input.price?.currency ?? null},
      product_url = ${input.productUrl},
      affiliate_url = ${input.affiliateUrl},
      source_snapshot_id = ${input.sourceSnapshotId},
      content_hash = ${input.contentHash},
      current_observed_at = ${input.observedAt},
      last_seen_at = ${input.observedAt},
      updated_at = ${input.observedAt}
    where id = ${existing.id}
    returning
      id,
      provider_product_id,
      offer_scope,
      provider_variant_id,
      country_code,
      availability_status,
      price_amount,
      price_currency,
      product_url,
      affiliate_url,
      source_snapshot_id,
      content_hash,
      current_observed_at,
      first_seen_at,
      last_seen_at,
      created_at,
      updated_at
  `) as OfferRow[];

  return {
    offer: toOffer(
      getRequiredOfferRow(
        updatedRows,
        "Mise à jour de l’offre fournisseur impossible.",
      ),
    ),
    created: false,
    changed: true,
    observationId,
  };
}

function createPostgresProviderMarketOfferRepositoryForExecutor({
  executor,
  recordObservation,
}: {
  executor: QueryExecutor;
  recordObservation(
    input: NormalizedProviderMarketOfferObservationInput,
  ): Promise<ProviderMarketOfferObservationResult>;
}): ProviderMarketOfferRepository {
  return {
    async getCurrentProviderMarketOffer(input) {
      try {
        const rows = (await executor`
          select
            id,
            provider_product_id,
            offer_scope,
            provider_variant_id,
            country_code,
            availability_status,
            price_amount,
            price_currency,
            product_url,
            affiliate_url,
            source_snapshot_id,
            content_hash,
            current_observed_at,
            first_seen_at,
            last_seen_at,
            created_at,
            updated_at
          from private.provider_product_market_offers
          where provider_product_id = ${input.providerProductId}
            and country_code = ${input.countryCode}
            and offer_scope = ${input.scope}
            and provider_variant_id is not distinct from ${input.providerVariantId}
          limit 1
        `) as OfferRow[];

        return rows[0] ? toOffer(rows[0]) : null;
      } catch (error) {
        throw toSafeProviderMarketOfferRepositoryError(
          error,
          "Lecture de l’offre fournisseur impossible.",
        );
      }
    },

    async listCurrentProviderMarketOffersForProduct(input) {
      try {
        const rows = (await executor`
          select
            id,
            provider_product_id,
            offer_scope,
            provider_variant_id,
            country_code,
            availability_status,
            price_amount,
            price_currency,
            product_url,
            affiliate_url,
            source_snapshot_id,
            content_hash,
            current_observed_at,
            first_seen_at,
            last_seen_at,
            created_at,
            updated_at
          from private.provider_product_market_offers
          where provider_product_id = ${input.providerProductId}
          order by
            array_position(
              array['FR','BE','DE','ES','IT','NL','PT','PL']::text[],
              country_code
            ) asc,
            id asc
        `) as OfferRow[];

        return rows.map(toOffer);
      } catch (error) {
        throw toSafeProviderMarketOfferRepositoryError(
          error,
          "Lecture des offres fournisseur impossible.",
        );
      }
    },

    async getProviderMarketOfferHistory(input) {
      try {
        const rows = (await executor`
          select
            observation.id,
            observation.market_offer_id,
            offer.offer_scope,
            offer.provider_variant_id,
            observation.availability_status,
            observation.price_amount,
            observation.price_currency,
            observation.product_url,
            observation.affiliate_url,
            observation.source_snapshot_id,
            observation.content_hash,
            observation.observed_at,
            observation.created_at
          from private.provider_product_market_offer_observations observation
          join private.provider_product_market_offers offer
            on offer.id = observation.market_offer_id
          where observation.market_offer_id = ${input.marketOfferId}
          order by observation.observed_at asc, observation.id asc
        `) as ObservationRow[];

        return rows.map(toObservation);
      } catch (error) {
        throw toSafeProviderMarketOfferRepositoryError(
          error,
          "Lecture de l’historique d’offre fournisseur impossible.",
        );
      }
    },

    async recordProviderMarketOfferObservation(input) {
      try {
        return await recordObservation(input);
      } catch (error) {
        throw toSafeProviderMarketOfferRepositoryError(
          error,
          "Persistance de l’offre fournisseur impossible.",
        );
      }
    },
  };
}

export function createPostgresProviderMarketOfferRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderMarketOfferRepository {
  return createPostgresProviderMarketOfferRepositoryForExecutor({
    executor: sql,
    recordObservation(input) {
      return sql.begin((transaction) =>
        recordProviderMarketOfferObservationInTransaction(transaction, input),
      );
    },
  });
}

export function createPostgresProviderMarketOfferTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): ProviderMarketOfferRepository {
  return createPostgresProviderMarketOfferRepositoryForExecutor({
    executor: transaction,
    recordObservation(input) {
      return recordProviderMarketOfferObservationInTransaction(transaction, input);
    },
  });
}
