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
          extraction.specs as extraction_specs
        from private.provider_products product
        left join lateral (
          select
            spec.extractor_version,
            spec.category,
            spec.specs
          from private.provider_product_spec_extractions spec
          where spec.provider_product_id = product.id
            and spec.extractor_version = ${input.extractorVersion}
          order by spec.extracted_at desc, spec.id asc
          limit 1
        ) extraction on true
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
