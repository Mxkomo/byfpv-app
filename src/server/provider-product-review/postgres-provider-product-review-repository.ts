import "server-only";

import postgres, { type Sql } from "postgres";
import type { MarketCountryCode } from "../../lib/market/market-context";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  ProviderProductReviewError,
  toSafeProviderProductReviewRepositoryError,
} from "./provider-product-review-errors";
import {
  normalizeProviderProductImageUrls,
  selectProviderProductSupplierUrl,
} from "./provider-product-review-media";
import { normalizeProviderProductReviewPrice } from "./provider-product-review-price";
import type {
  ProviderProductReviewEvent,
  ProviderProductReviewQueueItem,
  ProviderProductReviewRepository,
  ProviderProductReviewResult,
  ReviewStatus,
} from "./provider-product-review-types";
import { isMotorVariantCandidate } from "../provider-product-variants/provider-product-variant-types";
import type { ProviderMarketOfferScope } from "../provider-market-offers/provider-market-offer-types";
import { analyzeFrameReviewVariants } from "./provider-product-frame-review-preparation";
import {
  evaluateFrameCommercialConfigurationResolutionFreshness,
  isFrameCommercialConfiguration,
  unresolvedFrameVariantAmbiguities,
  type FrameCommercialConfigurationResolution,
} from "../frame-commercial-configuration-resolution";

type ProductReviewRow = {
  id: string;
  provider: "aliexpress";
  external_product_id: string;
  title: string | null;
  review_status: ReviewStatus;
  reviewed_category: ProviderProductReviewQueueItem["reviewedCategory"];
  price_amount: string | null;
  price_currency: string | null;
  market_offer_country_code: MarketCountryCode | null;
  market_offer_scope: ProviderMarketOfferScope | null;
  market_offer_availability_status:
    | NonNullable<ProviderProductReviewQueueItem["marketOffer"]>["availabilityStatus"]
    | null;
  market_offer_price_amount: string | null;
  market_offer_price_currency: string | null;
  market_offer_product_url: string | null;
  market_offer_affiliate_url: string | null;
  market_offer_current_observed_at: Date | null;
  affiliate_url: string | null;
  product_url: string | null;
  image_url: string | null;
  snapshot_product_detail_url: string | null;
  snapshot_product_main_image_url: string | null;
  snapshot_product_small_image_urls: unknown | null;
  classification_category: string | null;
  classification_confidence: string | null;
  classification_score: number | null;
  classification_version: string | null;
  source_snapshot_id: string;
  spec_extraction_id: string | null;
  spec_category: string | null;
  spec_extractor_version: string | null;
  spec_extraction_origin: "automatic" | "structured-source" | null;
  specs: unknown | null;
  extracted_at: Date | null;
  automatic_extraction_id: string | null;
  automatic_extraction_category: string | null;
  automatic_extractor_version: string | null;
  automatic_extraction_origin: "automatic" | "structured-source" | null;
  automatic_specs: unknown | null;
  automatic_extracted_at: Date | null;
  structured_source_category: ProviderProductReviewQueueItem["reviewedCategory"];
  structured_source_revision: number | null;
  structured_source_current_extraction_id: string | null;
  structured_source_snapshot_id: string | null;
  structured_source_frame_configuration_resolution_event_id?: string | null;
  structured_source_updated_at: Date | null;
  variant_resolution_status:
    | NonNullable<ProviderProductReviewQueueItem["variantResolution"]>["status"]
    | null;
  variant_detected_candidates: unknown | null;
  resolved_variant_id: string | null;
  resolved_candidate: unknown | null;
  publication_status:
    | NonNullable<ProviderProductReviewQueueItem["publication"]>["status"]
    | null;
  public_component_id: string | null;
  public_bundle_id: string | null;
  created_at: Date;
  updated_at: Date;
};

type ReviewEventRow = {
  id: string;
  provider_product_id: string;
  previous_status: ReviewStatus;
  next_status: ReviewStatus;
  previous_reviewed_category: ProviderProductReviewEvent["previousReviewedCategory"];
  next_reviewed_category: ProviderProductReviewEvent["nextReviewedCategory"];
  note: string | null;
  classification_category: string | null;
  classification_version: string | null;
  spec_extraction_id: string | null;
  spec_extractor_version: string | null;
  created_at: Date;
};

type ProductStatusRow = {
  id: string;
  title: string | null;
  last_snapshot_id: string;
  review_status: ReviewStatus;
  reviewed_category: ProviderProductReviewQueueItem["reviewedCategory"];
  classification_category: string | null;
  classification_confidence: string | null;
  classification_score: number | null;
  classification_version: string | null;
};

type SpecContextRow = {
  id: string;
  extractor_version: string;
  source_snapshot_id: string | null;
  extraction_origin: "automatic" | "structured-source";
  category: string;
  frame_configuration_resolution_event_id: string | null;
} | undefined;

function toQueueItem(row: ProductReviewRow): ProviderProductReviewQueueItem {
  const storedCandidates = Array.isArray(row.variant_detected_candidates)
    ? row.variant_detected_candidates.filter(isMotorVariantCandidate)
    : [];

  return {
    id: row.id,
    provider: row.provider,
    externalProductId: row.external_product_id,
    title: row.title,
    reviewStatus: row.review_status,
    reviewedCategory: row.reviewed_category,
    price: normalizeProviderProductReviewPrice({
      amount: row.price_amount,
      currency: row.price_currency,
    }),
    marketOffer:
      row.market_offer_country_code &&
      row.market_offer_scope &&
      row.market_offer_availability_status &&
      row.market_offer_current_observed_at
          ? {
            scope: row.market_offer_scope,
            countryCode: row.market_offer_country_code,
            availabilityStatus: row.market_offer_availability_status,
            price: normalizeProviderProductReviewPrice({
              amount: row.market_offer_price_amount,
              currency: row.market_offer_price_currency,
            }),
            productUrl: row.market_offer_product_url,
            affiliateUrl: row.market_offer_affiliate_url,
            observedAt: row.market_offer_current_observed_at,
          }
        : null,
    supplierUrl: selectProviderProductSupplierUrl({
      affiliateUrl: row.affiliate_url,
      productUrl: row.product_url,
      snapshotProductUrl: row.snapshot_product_detail_url,
    }),
    imageUrls: normalizeProviderProductImageUrls({
      mainImageUrl: row.image_url,
      snapshotMainImageUrl: row.snapshot_product_main_image_url,
      snapshotSmallImageUrls: row.snapshot_product_small_image_urls,
    }),
    classification: {
      category: row.classification_category,
      confidence: row.classification_confidence,
      score: row.classification_score,
      version: row.classification_version,
    },
    sourceSnapshotId: row.source_snapshot_id,
    specExtraction:
      row.spec_extraction_id &&
      row.spec_category &&
      row.spec_extractor_version &&
      row.extracted_at
        ? {
            id: row.spec_extraction_id,
            category: row.spec_category,
            extractorVersion: row.spec_extractor_version,
            extractionOrigin: row.spec_extraction_origin ?? undefined,
            specs: row.specs,
            extractedAt: row.extracted_at,
          }
        : null,
    automaticSpecExtraction:
      row.automatic_extraction_id &&
      row.automatic_extraction_category &&
      row.automatic_extractor_version &&
      row.automatic_extracted_at
        ? {
            id: row.automatic_extraction_id,
            category: row.automatic_extraction_category,
            extractorVersion: row.automatic_extractor_version,
            extractionOrigin: row.automatic_extraction_origin ?? undefined,
            specs: row.automatic_specs,
            extractedAt: row.automatic_extracted_at,
          }
        : null,
    structuredSpecSource:
      row.structured_source_category &&
      row.structured_source_revision &&
      row.structured_source_current_extraction_id &&
      row.structured_source_updated_at
        ? {
            category: row.structured_source_category,
            revision: row.structured_source_revision,
            currentExtractionId: row.structured_source_current_extraction_id,
            sourceSnapshotId: row.structured_source_snapshot_id,
            ...(row.structured_source_frame_configuration_resolution_event_id ===
            undefined
              ? {}
              : {
                  frameConfigurationResolutionEventId:
                    row.structured_source_frame_configuration_resolution_event_id,
                }),
            updatedAt: row.structured_source_updated_at,
          }
        : null,
    variantResolution:
      row.classification_category === "motor"
        ? {
            status:
              row.variant_resolution_status ?? "unavailable",
            candidates:
              row.variant_resolution_status === null ? [] : storedCandidates,
            resolvedVariantId: row.resolved_variant_id,
            resolvedCandidate: isMotorVariantCandidate(row.resolved_candidate)
              ? row.resolved_candidate
              : null,
          }
        : null,
    publication: row.publication_status
      ? {
          status: row.publication_status,
          targetType: row.public_component_id
            ? "component"
            : row.public_bundle_id
              ? "bundle"
              : null,
          targetId: row.public_component_id ?? row.public_bundle_id,
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toEvent(row: ReviewEventRow): ProviderProductReviewEvent {
  return {
    id: row.id,
    providerProductId: row.provider_product_id,
    previousStatus: row.previous_status,
    nextStatus: row.next_status,
    previousReviewedCategory: row.previous_reviewed_category,
    nextReviewedCategory: row.next_reviewed_category,
    note: row.note,
    classificationCategory: row.classification_category,
    classificationVersion: row.classification_version,
    specExtractionId: row.spec_extraction_id,
    specExtractorVersion: row.spec_extractor_version,
    createdAt: row.created_at,
  };
}

function getRequiredReturnedId(rows: Array<{ id: string }>, message: string) {
  const id = rows[0]?.id;

  if (!id) {
    throw new ProviderProductReviewError("repository-error", message);
  }

  return id;
}

export function createPostgresProviderProductReviewRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderProductReviewRepository {
  return {
    async getReviewQueue(input) {
      try {
        const statusFilter =
          input.status === null
            ? sql``
            : sql`where product.review_status = ${input.status}`;
        const rows = (await sql`
          select
            product.id,
            product.provider,
            product.external_product_id,
            product.title,
            product.review_status,
            product.reviewed_category,
            product.price_amount,
            product.price_currency,
            market_offer.country_code as market_offer_country_code,
            market_offer.offer_scope as market_offer_scope,
            market_offer.availability_status as market_offer_availability_status,
            market_offer.price_amount as market_offer_price_amount,
            market_offer.price_currency as market_offer_price_currency,
            market_offer.product_url as market_offer_product_url,
            market_offer.affiliate_url as market_offer_affiliate_url,
            market_offer.current_observed_at as market_offer_current_observed_at,
            product.affiliate_url,
            product.product_url,
            product.image_url,
            snapshot.raw_payload ->> 'product_detail_url' as snapshot_product_detail_url,
            snapshot.raw_payload ->> 'product_main_image_url' as snapshot_product_main_image_url,
            case
              when jsonb_typeof(snapshot.raw_payload -> 'product_small_image_urls') = 'array'
              then snapshot.raw_payload -> 'product_small_image_urls'
              else null
            end as snapshot_product_small_image_urls,
            product.classification_category,
            product.classification_confidence,
            product.classification_score,
            product.classification_version,
            product.last_snapshot_id as source_snapshot_id,
            extraction.id as spec_extraction_id,
            extraction.category as spec_category,
            extraction.extractor_version as spec_extractor_version,
            extraction.extraction_origin as spec_extraction_origin,
            extraction.specs,
            extraction.extracted_at,
            automatic_extraction.id as automatic_extraction_id,
            automatic_extraction.category as automatic_extraction_category,
            automatic_extraction.extractor_version as automatic_extractor_version,
            automatic_extraction.extraction_origin as automatic_extraction_origin,
            automatic_extraction.specs as automatic_specs,
            automatic_extraction.extracted_at as automatic_extracted_at,
            structured_source.category as structured_source_category,
            structured_source.revision as structured_source_revision,
            structured_source.current_extraction_id as structured_source_current_extraction_id,
            structured_source.source_snapshot_id as structured_source_snapshot_id,
            structured_source.frame_configuration_resolution_event_id as structured_source_frame_configuration_resolution_event_id,
            structured_source.updated_at as structured_source_updated_at,
            variant_resolution.status as variant_resolution_status,
            variant_resolution.detected_candidates as variant_detected_candidates,
            variant_resolution.resolved_variant_id,
            variant_resolution.resolved_candidate,
            publication.publication_status,
            publication.public_component_id,
            publication.public_bundle_id,
            product.created_at,
            product.updated_at
          from private.provider_products product
          left join private.provider_product_snapshots snapshot
            on snapshot.id = product.last_snapshot_id
          left join private.provider_product_variant_resolutions variant_resolution
            on variant_resolution.provider_product_id = product.id
          left join lateral (
            select offer.*
            from private.provider_product_market_offers offer
            where offer.provider_product_id = product.id
              and offer.country_code = ${input.marketCountryCode}
              and (
                offer.offer_scope = 'listing'
                or (
                  offer.offer_scope = 'variant'
                  and offer.provider_variant_id = variant_resolution.resolved_variant_id
                )
              )
            order by
              case when offer.offer_scope = 'variant' then 0 else 1 end,
              offer.updated_at desc,
              offer.id asc
            limit 1
          ) market_offer on true
          left join lateral (
            select
              source.category,
              source.revision,
              source.current_extraction_id,
              source.source_snapshot_id,
              source.frame_configuration_resolution_event_id,
              source.updated_at
            from private.provider_product_structured_spec_sources source
            where source.provider_product_id = product.id
            order by source.updated_at desc, source.id asc
            limit 1
          ) structured_source on true
          left join private.provider_product_spec_extractions extraction
            on extraction.id = structured_source.current_extraction_id
            and extraction.provider_product_id = product.id
            and extraction.category = structured_source.category
            and extraction.extraction_origin = 'structured-source'
            and extraction.extractor_version = ${input.specExtractorVersion}
          left join lateral (
            select automatic.*
            from private.provider_product_spec_extractions automatic
            where automatic.provider_product_id = product.id
              and automatic.extraction_origin = 'automatic'
              and automatic.extractor_version = ${input.specExtractorVersion}
            order by automatic.extracted_at desc, automatic.id asc
            limit 1
          ) automatic_extraction on true
          left join private.provider_product_publications publication
            on publication.provider_product_id = product.id
          ${statusFilter}
          order by
            case when ${input.status === null} and product.review_status = 'pending'
              then 0
              else 1
            end,
            product.updated_at asc,
            product.id asc
          limit ${input.limit}
        `) as ProductReviewRow[];

        return rows.map(toQueueItem);
      } catch (error) {
        throw toSafeProviderProductReviewRepositoryError(
          error,
          "Lecture de la file de revue impossible.",
        );
      }
    },

    async getReviewProduct(input) {
      try {
        const rows = (await sql`
          select
            product.id,
            product.provider,
            product.external_product_id,
            product.title,
            product.review_status,
            product.reviewed_category,
            product.price_amount,
            product.price_currency,
            market_offer.country_code as market_offer_country_code,
            market_offer.offer_scope as market_offer_scope,
            market_offer.availability_status as market_offer_availability_status,
            market_offer.price_amount as market_offer_price_amount,
            market_offer.price_currency as market_offer_price_currency,
            market_offer.product_url as market_offer_product_url,
            market_offer.affiliate_url as market_offer_affiliate_url,
            market_offer.current_observed_at as market_offer_current_observed_at,
            product.affiliate_url,
            product.product_url,
            product.image_url,
            snapshot.raw_payload ->> 'product_detail_url' as snapshot_product_detail_url,
            snapshot.raw_payload ->> 'product_main_image_url' as snapshot_product_main_image_url,
            case
              when jsonb_typeof(snapshot.raw_payload -> 'product_small_image_urls') = 'array'
              then snapshot.raw_payload -> 'product_small_image_urls'
              else null
            end as snapshot_product_small_image_urls,
            product.classification_category,
            product.classification_confidence,
            product.classification_score,
            product.classification_version,
            product.last_snapshot_id as source_snapshot_id,
            extraction.id as spec_extraction_id,
            extraction.category as spec_category,
            extraction.extractor_version as spec_extractor_version,
            extraction.extraction_origin as spec_extraction_origin,
            extraction.specs,
            extraction.extracted_at,
            automatic_extraction.id as automatic_extraction_id,
            automatic_extraction.category as automatic_extraction_category,
            automatic_extraction.extractor_version as automatic_extractor_version,
            automatic_extraction.extraction_origin as automatic_extraction_origin,
            automatic_extraction.specs as automatic_specs,
            automatic_extraction.extracted_at as automatic_extracted_at,
            structured_source.category as structured_source_category,
            structured_source.revision as structured_source_revision,
            structured_source.current_extraction_id as structured_source_current_extraction_id,
            structured_source.source_snapshot_id as structured_source_snapshot_id,
            structured_source.frame_configuration_resolution_event_id as structured_source_frame_configuration_resolution_event_id,
            structured_source.updated_at as structured_source_updated_at,
            variant_resolution.status as variant_resolution_status,
            variant_resolution.detected_candidates as variant_detected_candidates,
            variant_resolution.resolved_variant_id,
            variant_resolution.resolved_candidate,
            publication.publication_status,
            publication.public_component_id,
            publication.public_bundle_id,
            product.created_at,
            product.updated_at
          from private.provider_products product
          left join private.provider_product_snapshots snapshot
            on snapshot.id = product.last_snapshot_id
          left join private.provider_product_variant_resolutions variant_resolution
            on variant_resolution.provider_product_id = product.id
          left join lateral (
            select offer.*
            from private.provider_product_market_offers offer
            where offer.provider_product_id = product.id
              and offer.country_code = ${input.marketCountryCode}
              and (
                offer.offer_scope = 'listing'
                or (
                  offer.offer_scope = 'variant'
                  and offer.provider_variant_id = variant_resolution.resolved_variant_id
                )
              )
            order by
              case when offer.offer_scope = 'variant' then 0 else 1 end,
              offer.updated_at desc,
              offer.id asc
            limit 1
          ) market_offer on true
          left join lateral (
            select
              source.category,
              source.revision,
              source.current_extraction_id,
              source.source_snapshot_id,
              source.frame_configuration_resolution_event_id,
              source.updated_at
            from private.provider_product_structured_spec_sources source
            where source.provider_product_id = product.id
            order by source.updated_at desc, source.id asc
            limit 1
          ) structured_source on true
          left join private.provider_product_spec_extractions extraction
            on extraction.id = structured_source.current_extraction_id
            and extraction.provider_product_id = product.id
            and extraction.category = structured_source.category
            and extraction.extraction_origin = 'structured-source'
            and extraction.extractor_version = ${input.specExtractorVersion}
          left join lateral (
            select automatic.*
            from private.provider_product_spec_extractions automatic
            where automatic.provider_product_id = product.id
              and automatic.extraction_origin = 'automatic'
              and automatic.extractor_version = ${input.specExtractorVersion}
            order by automatic.extracted_at desc, automatic.id asc
            limit 1
          ) automatic_extraction on true
          left join private.provider_product_publications publication
            on publication.provider_product_id = product.id
          where product.id = ${input.providerProductId}
          limit 1
        `) as ProductReviewRow[];
        const row = rows[0];

        if (!row) {
          return null;
        }

        const history = await this.getReviewHistory({
          providerProductId: input.providerProductId,
        });

        return {
          ...toQueueItem(row),
          history,
        };
      } catch (error) {
        throw toSafeProviderProductReviewRepositoryError(
          error,
          "Lecture du produit à revoir impossible.",
        );
      }
    },

    async changeReviewStatus(input) {
      try {
        let result: ProviderProductReviewResult | null = null;

        await sql.begin(async (transaction) => {
          const productRows = (await transaction`
            select
              id,
              title,
              last_snapshot_id,
              review_status,
              reviewed_category,
              classification_category,
              classification_confidence,
              classification_score,
              classification_version
            from private.provider_products
            where id = ${input.providerProductId}
            for update
          `) as ProductStatusRow[];
          const product = productRows[0];

          if (!product) {
            throw new ProviderProductReviewError(
              "not-found",
              "Produit fournisseur introuvable.",
            );
          }

          const nextReviewedCategory =
            input.reviewedCategoryChange.mode === "replace"
              ? input.reviewedCategoryChange.value
              : product.reviewed_category;
          let frameAnalysis: ReturnType<typeof analyzeFrameReviewVariants> | null =
            null;
          let frameResolution: FrameCommercialConfigurationResolution | null =
            null;

          if (
            input.nextStatus === "approved" &&
            nextReviewedCategory === "frame"
          ) {
            frameAnalysis = analyzeFrameReviewVariants({
              title: product.title,
              classification: {
                category: product.classification_category,
                confidence: product.classification_confidence,
                score: product.classification_score,
                version: product.classification_version,
              },
            });

            if (
              frameAnalysis.detectedCommercialConfigurations.length > 1
            ) {
              const resolutionRows = (await transaction`
                select
                  resolution.provider_product_id,
                  resolution.selected_configuration,
                  resolution.detected_configurations,
                  resolution.source_snapshot_id,
                  resolution.analyzer_version,
                  resolution.revision,
                  resolution.created_by,
                  resolution.created_at,
                  resolution.updated_at,
                  event.id as event_id,
                  event.created_at as event_created_at
                from private.provider_product_frame_configuration_resolutions resolution
                join private.provider_product_frame_configuration_resolution_events event
                  on event.provider_product_id = resolution.provider_product_id
                  and event.revision = resolution.revision
                where resolution.provider_product_id = ${product.id}
                for update of resolution
              `) as Array<{
                provider_product_id: string;
                selected_configuration: unknown;
                detected_configurations: unknown;
                source_snapshot_id: string;
                analyzer_version: string;
                revision: number;
                created_by: string;
                created_at: Date;
                updated_at: Date;
                event_id: string;
                event_created_at: Date;
              }>;
              const row = resolutionRows[0];

              if (
                row &&
                isFrameCommercialConfiguration(row.selected_configuration) &&
                Array.isArray(row.detected_configurations) &&
                row.detected_configurations.every(
                  isFrameCommercialConfiguration,
                )
              ) {
                frameResolution = {
                  providerProductId: row.provider_product_id,
                  selectedConfiguration: row.selected_configuration,
                  detectedConfigurations: row.detected_configurations,
                  sourceSnapshotId: row.source_snapshot_id,
                  analyzerVersion: row.analyzer_version,
                  revision: row.revision,
                  createdBy: row.created_by,
                  createdAt: row.created_at,
                  updatedAt: row.updated_at,
                  currentEvent: {
                    id: row.event_id,
                    providerProductId: row.provider_product_id,
                    selectedConfiguration: row.selected_configuration,
                    detectedConfigurations: row.detected_configurations,
                    sourceSnapshotId: row.source_snapshot_id,
                    analyzerVersion: row.analyzer_version,
                    revision: row.revision,
                    createdBy: row.created_by,
                    createdAt: row.event_created_at,
                  },
                };
              }
            }

            const freshness =
              evaluateFrameCommercialConfigurationResolutionFreshness({
                providerProductId: product.id,
                sourceSnapshotId: product.last_snapshot_id,
                analysis: frameAnalysis,
                resolution: frameResolution,
              });
            const unresolvedAmbiguities = unresolvedFrameVariantAmbiguities({
              analysis: frameAnalysis,
              resolutionFresh: freshness.fresh,
            });

            if (unresolvedAmbiguities.length > 0) {
              throw new ProviderProductReviewError(
                "invalid-input",
                "Une variante technique fournisseur reste ambiguë.",
              );
            }
          }

          if (
            product.review_status === input.nextStatus &&
            product.reviewed_category === nextReviewedCategory
          ) {
            result = {
              providerProductId: product.id,
              previousStatus: product.review_status,
              currentStatus: product.review_status,
              changed: false,
              eventId: null,
            };
            return;
          }

          const specRows = (await transaction`
            select
              extraction.id,
              extraction.extractor_version,
              extraction.extraction_origin,
              extraction.category,
              source.source_snapshot_id,
              source.frame_configuration_resolution_event_id
            from private.provider_product_structured_spec_sources source
            join private.provider_product_spec_extractions extraction
              on extraction.id = source.current_extraction_id
              and extraction.provider_product_id = source.provider_product_id
              and extraction.category = source.category
              and extraction.extraction_origin = 'structured-source'
            where source.provider_product_id = ${product.id}
              and source.category = ${nextReviewedCategory}
              and extraction.extractor_version = ${input.specExtractorVersion}
            limit 1
          `) as SpecContextRow[];
          const spec = specRows[0] ?? null;

          if (
            input.nextStatus === "approved" &&
            nextReviewedCategory === "frame" &&
            (!spec ||
              spec.source_snapshot_id !== product.last_snapshot_id ||
              spec.category !== "frame" ||
              spec.extraction_origin !== "structured-source")
          ) {
            throw new ProviderProductReviewError(
              "invalid-input",
              "La source structurée Frame ne correspond plus aux données fournisseur courantes. Rechargez et reconfirmez les spécifications.",
            );
          }

          if (
            input.nextStatus === "approved" &&
            nextReviewedCategory === "frame" &&
            (frameAnalysis?.detectedCommercialConfigurations.length ?? 0) >
              1 &&
            spec?.frame_configuration_resolution_event_id !==
              frameResolution?.currentEvent.id
          ) {
            throw new ProviderProductReviewError(
              "invalid-input",
              "La source structurée Frame doit être reconfirmée avec la résolution commerciale courante.",
            );
          }

          const updatedRows = (await transaction`
            update private.provider_products
            set
              review_status = ${input.nextStatus},
              reviewed_category = ${nextReviewedCategory},
              updated_at = ${input.changedAt}
            where id = ${product.id}
            returning id
          `) as Array<{ id: string }>;

          getRequiredReturnedId(
            updatedRows,
            "Changement du statut de revue impossible.",
          );

          const eventRows = (await transaction`
            insert into private.provider_product_review_events (
              provider_product_id,
              previous_status,
              next_status,
              previous_reviewed_category,
              next_reviewed_category,
              note,
              classification_category,
              classification_version,
              spec_extraction_id,
              spec_extractor_version,
              created_at
            )
            values (
              ${product.id},
              ${product.review_status},
              ${input.nextStatus},
              ${product.reviewed_category},
              ${nextReviewedCategory},
              ${input.note},
              ${product.classification_category},
              ${product.classification_version},
              ${spec?.id ?? null},
              ${spec?.extractor_version ?? null},
              ${input.changedAt}
            )
            returning id
          `) as Array<{ id: string }>;
          const eventId = getRequiredReturnedId(
            eventRows,
            "Création de l’événement de revue impossible.",
          );

          result = {
            providerProductId: product.id,
            previousStatus: product.review_status,
            currentStatus: input.nextStatus,
            changed: true,
            eventId,
          };
        });

        if (!result) {
          throw new ProviderProductReviewError(
            "repository-error",
            "Changement du statut de revue impossible.",
          );
        }

        return result;
      } catch (error) {
        throw toSafeProviderProductReviewRepositoryError(
          error,
          "Changement du statut de revue impossible.",
        );
      }
    },

    async getReviewHistory(input) {
      try {
        const rows = (await sql`
          select
            id,
            provider_product_id,
            previous_status,
            next_status,
            previous_reviewed_category,
            next_reviewed_category,
            note,
            classification_category,
            classification_version,
            spec_extraction_id,
            spec_extractor_version,
            created_at
          from private.provider_product_review_events
          where provider_product_id = ${input.providerProductId}
          order by created_at asc, id asc
        `) as ReviewEventRow[];

        return rows.map(toEvent);
      } catch (error) {
        throw toSafeProviderProductReviewRepositoryError(
          error,
          "Lecture de l’historique de revue impossible.",
        );
      }
    },
  };
}
