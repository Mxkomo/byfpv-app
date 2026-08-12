import "server-only";

import postgres, {
  type JSONValue,
  type Sql,
  type TransactionSql,
} from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { getMarketCurrencyCode } from "../../lib/market/market-currency";
import { isMarketCountryCode } from "../../lib/market/market-context";
import {
  PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES,
} from "../provider-market-offers/provider-market-offer-types";
import {
  FcEscStackPublicationRepositoryError,
  isFcEscStackBundleSlugConflict,
  isFcEscStackMemberConstraintViolation,
  toSafeFcEscStackPublicationRepositoryError,
} from "./fc-esc-stack-publication-repository-errors";
import type {
  FcEscStackPublicationBundleRow,
  FcEscStackPublicationRepository,
  FcEscStackPublicationRow,
  PublishFcEscStackInput,
  PublishFcEscStackResult,
} from "./fc-esc-stack-publication-repository-types";
import {
  toFcEscStackBundleFromPostgresRow,
  toFcEscStackBundleInsertParameters,
  toFcEscStackBundleItemInsertParameters,
  toFcEscStackPublicationFromPostgresRow,
  toPublishFcEscStackResult,
} from "./postgres-fc-esc-stack-publication-mappers";

function normalizeInput(input: PublishFcEscStackInput) {
  const providerProductId = input.providerProductId.trim();

  if (
    !providerProductId ||
    !Number.isSafeInteger(input.structuredSourceRevision) ||
    input.structuredSourceRevision < 1 ||
    !(input.publishedAt instanceof Date) ||
    Number.isNaN(input.publishedAt.getTime())
  ) {
    throw new FcEscStackPublicationRepositoryError(
      "invalid-input",
      "Entrée de publication de stack invalide.",
    );
  }

  return { ...input, providerProductId };
}

function invalidBundlePersistence(error: unknown) {
  if (error instanceof FcEscStackPublicationRepositoryError) return error;
  if (isFcEscStackBundleSlugConflict(error)) {
    return toSafeFcEscStackPublicationRepositoryError(error);
  }
  if (isFcEscStackMemberConstraintViolation(error)) {
    return toSafeFcEscStackPublicationRepositoryError(error);
  }
  return new FcEscStackPublicationRepositoryError(
    "invalid-bundle-persistence",
    "Persistance de la stack publique impossible.",
  );
}

function publicationPersistenceFailed(error: unknown) {
  if (error instanceof FcEscStackPublicationRepositoryError) return error;
  return new FcEscStackPublicationRepositoryError(
    "publication-persistence-failed",
    "Persistance de la publication fournisseur impossible.",
  );
}

async function getLockedPublication({
  transaction,
  providerProductId,
}: Readonly<{
  transaction: TransactionSql;
  providerProductId: string;
}>) {
  const rows = (await transaction`
    select
      id,
      provider_product_id,
      public_component_id,
      public_bundle_id,
      publication_status
    from private.provider_product_publications
    where provider_product_id = ${providerProductId}
    for update
  `) as FcEscStackPublicationRow[];

  return rows[0]
    ? toFcEscStackPublicationFromPostgresRow({
        row: rows[0],
        expectedProviderProductId: providerProductId,
      })
    : null;
}

async function createUnpublishedPublication({
  transaction,
  providerProductId,
  createdAt,
}: Readonly<{
  transaction: TransactionSql;
  providerProductId: string;
  createdAt: Date;
}>) {
  let rows: FcEscStackPublicationRow[];

  try {
    rows = (await transaction`
      insert into private.provider_product_publications (
        provider_product_id,
        public_component_id,
        public_bundle_id,
        publication_status,
        created_at,
        updated_at,
        published_at,
        withdrawn_at
      )
      values (
        ${providerProductId},
        ${null},
        ${null},
        ${"unpublished"},
        ${createdAt},
        ${createdAt},
        ${null},
        ${null}
      )
      returning
        id,
        provider_product_id,
        public_component_id,
        public_bundle_id,
        publication_status
    `) as FcEscStackPublicationRow[];
  } catch (error) {
    throw publicationPersistenceFailed(error);
  }

  const row = rows[0];
  if (!row) {
    throw new FcEscStackPublicationRepositoryError(
      "publication-persistence-failed",
      "Création de la publication fournisseur impossible.",
    );
  }
  return toFcEscStackPublicationFromPostgresRow({
    row,
    expectedProviderProductId: providerProductId,
  });
}

async function getPublishedBundle({
  transaction,
  publicBundleId,
}: Readonly<{
  transaction: TransactionSql;
  publicBundleId: string;
}>) {
  const rows = (await transaction`
    select id, slug, catalog_status
    from public.component_bundles
    where id = ${publicBundleId}
    limit 1
  `) as FcEscStackPublicationBundleRow[];
  const row = rows[0];

  if (!row) {
    throw new FcEscStackPublicationRepositoryError(
      "invalid-publication-state",
      "La cible bundle de la publication fournisseur est introuvable.",
    );
  }
  return toFcEscStackBundleFromPostgresRow(row);
}

async function existingPublicationResult({
  transaction,
  providerProductId,
  publication,
}: Readonly<{
  transaction: TransactionSql;
  providerProductId: string;
  publication: ReturnType<typeof toFcEscStackPublicationFromPostgresRow>;
}>): Promise<PublishFcEscStackResult | null> {
  switch (publication.publication_status) {
    case "unpublished":
      if (
        publication.public_component_id !== null ||
        publication.public_bundle_id !== null
      ) {
        throw new FcEscStackPublicationRepositoryError(
          "publication-target-conflict",
          "La publication fournisseur possède déjà une cible publique.",
        );
      }
      return null;
    case "withdrawn":
      throw new FcEscStackPublicationRepositoryError(
        "publication-withdrawn",
        "Une publication retirée ne peut pas être republiée automatiquement.",
      );
    case "published": {
      if (publication.public_component_id !== null) {
        throw new FcEscStackPublicationRepositoryError(
          "publication-target-conflict",
          "La publication fournisseur cible déjà un composant public.",
        );
      }
      if (publication.public_bundle_id === null) {
        throw new FcEscStackPublicationRepositoryError(
          "invalid-publication-state",
          "La publication fournisseur publiée ne possède aucune cible.",
        );
      }
      const bundle = await getPublishedBundle({
        transaction,
        publicBundleId: publication.public_bundle_id,
      });
      return toPublishFcEscStackResult({
        providerProductId,
        publication,
        bundle,
        changed: false,
      });
    }
  }
}

async function assertBundleSlugAvailable({
  transaction,
  slug,
}: Readonly<{ transaction: TransactionSql; slug: string }>) {
  const rows = (await transaction`
    select id
    from public.component_bundles
    where slug = ${slug}
    limit 1
  `) as Array<{ id: unknown }>;

  if (rows.length > 0) {
    throw new FcEscStackPublicationRepositoryError(
      "bundle-slug-conflict",
      "Une stack publique utilise déjà ce slug.",
    );
  }
}

async function insertBundle({
  transaction,
  input,
}: Readonly<{
  transaction: TransactionSql;
  input: ReturnType<typeof normalizeInput>;
}>) {
  const bundle = toFcEscStackBundleInsertParameters({
    stack: input.stack,
    createdAt: input.publishedAt,
  });
  let rows: FcEscStackPublicationBundleRow[];

  try {
    rows = (await transaction`
      insert into public.component_bundles (
        bundle_type,
        integration_mode,
        brand,
        model,
        slug,
        description,
        image_url,
        mount_pattern_mm,
        fc_esc_connection,
        stack_height_mm,
        total_weight_grams,
        catalog_status,
        withdrawn_at,
        created_at,
        updated_at
      )
      values (
        ${bundle.bundle_type},
        ${bundle.integration_mode},
        ${bundle.brand},
        ${bundle.model},
        ${bundle.slug},
        ${bundle.description},
        ${bundle.image_url},
        ${bundle.mount_pattern_mm},
        ${bundle.fc_esc_connection},
        ${bundle.stack_height_mm},
        ${bundle.total_weight_grams},
        ${bundle.catalog_status},
        ${bundle.withdrawn_at},
        ${bundle.created_at},
        ${bundle.updated_at}
      )
      returning id, slug, catalog_status
    `) as FcEscStackPublicationBundleRow[];
  } catch (error) {
    throw invalidBundlePersistence(error);
  }

  const row = rows[0];
  if (!row) {
    throw new FcEscStackPublicationRepositoryError(
      "invalid-bundle-persistence",
      "Création de la stack publique impossible.",
    );
  }
  return toFcEscStackBundleFromPostgresRow(row);
}

async function insertBundleItem({
  transaction,
  item,
}: Readonly<{
  transaction: TransactionSql;
  item: ReturnType<typeof toFcEscStackBundleItemInsertParameters>[number];
}>) {
  try {
    await transaction`
      insert into public.component_bundle_items (
        bundle_id,
        role,
        specifications,
        created_at,
        updated_at
      )
      values (
        ${item.bundle_id},
        ${item.role},
        ${transaction.json(item.specifications as JSONValue)},
        ${item.created_at},
        ${item.updated_at}
      )
    `;
  } catch (error) {
    throw invalidBundlePersistence(error);
  }
}

async function validateExactBundleMembers(transaction: TransactionSql) {
  try {
    await transaction`
      set constraints
        component_bundles_exact_members_check,
        component_bundle_items_exact_members_check
      immediate
    `;
    await transaction`
      set constraints
        component_bundles_exact_members_check,
        component_bundle_items_exact_members_check
      deferred
    `;
  } catch (error) {
    throw invalidBundlePersistence(error);
  }
}

type BundleMarketOfferSourceRow = Readonly<{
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

function parseBundleMarketOfferSource(row: BundleMarketOfferSourceRow) {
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
    throw new FcEscStackPublicationRepositoryError(
      "invalid-bundle-persistence",
      "L’offre de marché de la stack est invalide.",
    );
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

async function publishBundleMarketOffers({
  transaction,
  providerProductId,
  publicBundleId,
  publishedAt,
}: {
  transaction: TransactionSql;
  providerProductId: string;
  publicBundleId: string;
  publishedAt: Date;
}) {
  let sourceRows: BundleMarketOfferSourceRow[];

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
      where offer.provider_product_id = ${providerProductId}
      order by offer.country_code
    `) as BundleMarketOfferSourceRow[];
  } catch (error) {
    throw invalidBundlePersistence(error);
  }

  for (const sourceRow of sourceRows) {
    const offer = parseBundleMarketOfferSource(sourceRow);
    let rows: Array<{ id: unknown }>;

    try {
      rows = (await transaction`
        insert into public.component_bundle_market_offers (
          public_bundle_id,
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
          ${publicBundleId},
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
          ${publishedAt},
          ${publishedAt},
          ${publishedAt}
        )
        on conflict (public_bundle_id, external_product_id, country_code)
        do update set
          price_amount = excluded.price_amount,
          affiliate_url = excluded.affiliate_url,
          current_observed_at = excluded.current_observed_at
        returning id
      `) as Array<{ id: unknown }>;
    } catch (error) {
      throw invalidBundlePersistence(error);
    }

    if (typeof rows[0]?.id !== "string") {
      throw new FcEscStackPublicationRepositoryError(
        "invalid-bundle-persistence",
        "Publication de l’offre de marché de la stack impossible.",
      );
    }
  }
}

async function publishProviderProductBundle({
  transaction,
  providerProductId,
  publicationId,
  publicBundleId,
  publishedAt,
  structuredSpecSourceEventId,
}: Readonly<{
  transaction: TransactionSql;
  providerProductId: string;
  publicationId: string;
  publicBundleId: string;
  publishedAt: Date;
  structuredSpecSourceEventId: string;
}>) {
  let rows: FcEscStackPublicationRow[];

  try {
    rows = (await transaction`
      update private.provider_product_publications
      set
        public_component_id = ${null},
        public_bundle_id = ${publicBundleId},
        publication_status = ${"published"},
        updated_at = ${publishedAt},
        published_at = ${publishedAt},
        withdrawn_at = ${null}
        , structured_spec_source_event_id = ${structuredSpecSourceEventId}
      where id = ${publicationId}
      returning
        id,
        provider_product_id,
        public_component_id,
        public_bundle_id,
        publication_status
    `) as FcEscStackPublicationRow[];
  } catch (error) {
    throw publicationPersistenceFailed(error);
  }

  const row = rows[0];
  if (!row) {
    throw new FcEscStackPublicationRepositoryError(
      "publication-persistence-failed",
      "Mutation de la publication fournisseur impossible.",
    );
  }
  return toFcEscStackPublicationFromPostgresRow({
    row,
    expectedProviderProductId: providerProductId,
  });
}

async function insertPublicationEvent({
  transaction,
  providerProductId,
  publicationId,
  publicBundleId,
  previousStatus,
  publishedAt,
}: Readonly<{
  transaction: TransactionSql;
  providerProductId: string;
  publicationId: string;
  publicBundleId: string;
  previousStatus: "unpublished";
  publishedAt: Date;
}>) {
  let rows: Array<{ id: unknown }>;

  try {
    rows = (await transaction`
      insert into private.provider_product_publication_events (
        publication_id,
        provider_product_id,
        previous_status,
        next_status,
        previous_public_component_id,
        previous_public_bundle_id,
        next_public_component_id,
        next_public_bundle_id,
        note,
        created_at
      )
      values (
        ${publicationId},
        ${providerProductId},
        ${previousStatus},
        ${"published"},
        ${null},
        ${null},
        ${null},
        ${publicBundleId},
        ${null},
        ${publishedAt}
      )
      returning id
    `) as Array<{ id: unknown }>;
  } catch (error) {
    throw publicationPersistenceFailed(error);
  }

  if (typeof rows[0]?.id !== "string" || !rows[0].id.trim()) {
    throw new FcEscStackPublicationRepositoryError(
      "publication-persistence-failed",
      "Création de l'événement de publication impossible.",
    );
  }
}

async function publishInTransaction(
  transaction: TransactionSql,
  rawInput: PublishFcEscStackInput,
): Promise<PublishFcEscStackResult> {
  const input = normalizeInput(rawInput);
  const providerRows = (await transaction`
    select id
    from private.provider_products
    where id = ${input.providerProductId}
    for update
  `) as Array<{ id: unknown }>;

  if (providerRows.length !== 1) {
    throw new FcEscStackPublicationRepositoryError(
      "provider-product-not-found",
      "Produit fournisseur introuvable.",
    );
  }

  const sourceEventRows = (await transaction`
    select event.id, source.revision
    from private.provider_product_structured_spec_sources source
    join private.provider_product_structured_spec_source_events event
      on event.structured_spec_source_id = source.id
      and event.revision = source.revision
      and event.provider_product_id = source.provider_product_id
      and event.category = source.category
    where source.provider_product_id = ${input.providerProductId}
      and source.category = ${"fc-esc-stack"}
    limit 1
    for share of source, event
  `) as Array<{ id: unknown; revision: unknown }>;
  const sourceEvent = sourceEventRows[0];

  if (
    typeof sourceEvent?.id !== "string" ||
    sourceEvent.revision !== input.structuredSourceRevision
  ) {
    throw new FcEscStackPublicationRepositoryError(
      "stale-structured-source-revision",
      "Les données techniques ont changé. Recalculez l’aperçu avant de publier.",
    );
  }

  const lockedPublication = await getLockedPublication({
    transaction,
    providerProductId: input.providerProductId,
  });
  const publication =
    lockedPublication ??
    (await createUnpublishedPublication({
      transaction,
      providerProductId: input.providerProductId,
      createdAt: input.publishedAt,
    }));
  const unchanged = await existingPublicationResult({
    transaction,
    providerProductId: input.providerProductId,
    publication,
  });

  if (unchanged) return unchanged;

  await assertBundleSlugAvailable({
    transaction,
    slug: input.stack.slug,
  });
  const bundle = await insertBundle({ transaction, input });
  const items = toFcEscStackBundleItemInsertParameters({
    stack: input.stack,
    publicBundleId: bundle.id,
    createdAt: input.publishedAt,
  });

  await insertBundleItem({ transaction, item: items[0] });
  await insertBundleItem({ transaction, item: items[1] });
  await validateExactBundleMembers(transaction);
  await publishBundleMarketOffers({
    transaction,
    providerProductId: input.providerProductId,
    publicBundleId: bundle.id,
    publishedAt: input.publishedAt,
  });

  const changedPublication = await publishProviderProductBundle({
    transaction,
    providerProductId: input.providerProductId,
    publicationId: publication.id,
    publicBundleId: bundle.id,
    publishedAt: input.publishedAt,
    structuredSpecSourceEventId: sourceEvent.id,
  });
  await insertPublicationEvent({
    transaction,
    providerProductId: input.providerProductId,
    publicationId: changedPublication.id,
    publicBundleId: bundle.id,
    previousStatus: "unpublished",
    publishedAt: input.publishedAt,
  });

  return toPublishFcEscStackResult({
    providerProductId: input.providerProductId,
    publication: changedPublication,
    bundle,
    changed: true,
  });
}

function createBoundRepository(
  transaction: TransactionSql,
): FcEscStackPublicationRepository {
  return {
    async publish(input) {
      try {
        return await publishInTransaction(transaction, input);
      } catch (error) {
        throw toSafeFcEscStackPublicationRepositoryError(error);
      }
    },
  };
}

export function createPostgresFcEscStackPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: Readonly<{
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}>): FcEscStackPublicationRepository {
  return {
    async publish(input) {
      try {
        return (await sql.begin((transaction) =>
          publishInTransaction(transaction, input),
        )) as PublishFcEscStackResult;
      } catch (error) {
        throw toSafeFcEscStackPublicationRepositoryError(error);
      }
    },
  };
}

export function createPostgresFcEscStackPublicationTransactionRepository({
  transaction,
}: Readonly<{
  transaction: TransactionSql;
}>): FcEscStackPublicationRepository {
  return createBoundRepository(transaction);
}
