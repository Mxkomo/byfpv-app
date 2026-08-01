import {
  toComponentPublicationProviderSourceFromPostgresRow,
} from "./postgres-component-publication-mappers";
import type {
  ComponentPublicationProviderSource,
  ComponentPublicationProviderSourceRow,
  PostgresComponentPublicationErrorAdapter,
  PostgresComponentPublicationMessages,
} from "./postgres-component-publication-types";

export type PostgresComponentPublicationSourceQueryExecutor = (
  template: TemplateStringsArray,
  ...parameters: readonly string[]
) => PromiseLike<readonly ComponentPublicationProviderSourceRow[]>;

export type PostgresComponentPublicationSourceReader = Readonly<{
  getProviderProductPublicationSource(input: Readonly<{
    providerProductId: string;
    extractorVersion: string;
  }>): Promise<ComponentPublicationProviderSource | null>;
}>;

export type CreatePostgresComponentPublicationSourceReaderOptions =
  Readonly<{
    sql: PostgresComponentPublicationSourceQueryExecutor;
    errors: PostgresComponentPublicationErrorAdapter;
    messages: PostgresComponentPublicationMessages;
  }>;

export function createPostgresComponentPublicationSourceReader({
  sql,
  errors,
  messages,
}: CreatePostgresComponentPublicationSourceReaderOptions): PostgresComponentPublicationSourceReader {
  return Object.freeze({
    async getProviderProductPublicationSource(input) {
      const rows = await sql`
        select
          product.id,
          product.review_status,
          product.reviewed_category,
          product.title,
          product.image_url,
          product.classification_category,
          product.classification_confidence,
          extraction.extractor_version as extraction_extractor_version,
          extraction.category as extraction_category,
          extraction.specs as extraction_specs,
          source.revision as source_revision,
          source.current_extraction_id as source_current_extraction_id,
          source.source_snapshot_id,
          variant_resolution.status as variant_resolution_status,
          variant_resolution.detected_candidates as variant_detected_candidates,
          variant_resolution.resolved_variant_id,
          variant_resolution.resolved_candidate
        from private.provider_products product
        left join private.provider_product_structured_spec_sources source
          on source.provider_product_id = product.id
          and source.category = product.reviewed_category
        left join private.provider_product_spec_extractions extraction
          on extraction.id = source.current_extraction_id
          and extraction.provider_product_id = product.id
          and extraction.category = source.category
          and extraction.extraction_origin = 'structured-source'
          and extraction.extractor_version = ${input.extractorVersion}
        left join private.provider_product_variant_resolutions variant_resolution
          on variant_resolution.provider_product_id = product.id
        where product.id = ${input.providerProductId}
        limit 1
      `;
      const row = rows[0];

      return row
        ? toComponentPublicationProviderSourceFromPostgresRow({
            row,
            expectedProviderProductId: input.providerProductId,
            errors,
            messages,
          })
        : null;
    },
  });
}
