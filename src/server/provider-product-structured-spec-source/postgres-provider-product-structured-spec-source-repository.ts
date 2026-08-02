import "server-only";

import postgres, {
  type JSONValue,
  type Sql,
  type TransactionSql,
} from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  ProviderProductStructuredSpecSourceError,
  toSafeProviderProductStructuredSpecSourceRepositoryError,
} from "./provider-product-structured-spec-source-errors";
import {
  getProviderProductStructuredSpecSourceDefinition,
  isProviderProductStructuredSpecSourceCategory,
} from "./provider-product-structured-spec-source-registry";
import type {
  ProviderProductStructuredSpecSource,
  ProviderProductStructuredSpecSourceCategory,
  ProviderProductStructuredSpecSourceRepository,
  SaveProviderProductStructuredSpecSourceRepositoryInput,
} from "./provider-product-structured-spec-source-types";
import { FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION } from "../aliexpress-frame-ingestion/frame-variant-ambiguity";

type SourceRow = {
  id: string;
  provider_product_id: string;
  category: string;
  source_version: string;
  revision: number;
  current_extraction_id: string | null;
  source_snapshot_id: string | null;
  frame_configuration_resolution_event_id?: string | null;
  specs: unknown;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

function rowToSource<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
>(
  row: SourceRow,
  expectedCategory: TCategory,
): ProviderProductStructuredSpecSource<TCategory> {
  if (
    !isProviderProductStructuredSpecSourceCategory(row.category) ||
    row.category !== expectedCategory
  ) {
    throw new ProviderProductStructuredSpecSourceError(
      "repository-error",
      "La catégorie de source structurée enregistrée est invalide.",
    );
  }

  const definition =
    getProviderProductStructuredSpecSourceDefinition(expectedCategory);

  if (row.source_version !== definition.sourceVersion) {
    throw new ProviderProductStructuredSpecSourceError(
      "repository-error",
      "La version de source structurée enregistrée est invalide.",
    );
  }

  const parsed = definition.schema.safeParse(row.specs);

  if (!parsed.success) {
    throw new ProviderProductStructuredSpecSourceError(
      "repository-error",
      "La source structurée enregistrée est invalide.",
    );
  }

  return Object.freeze({
    id: row.id,
    providerProductId: row.provider_product_id,
    category: expectedCategory,
    sourceVersion: definition.sourceVersion,
    revision: row.revision,
    currentExtractionId: row.current_extraction_id,
    sourceSnapshotId: row.source_snapshot_id,
    ...(row.frame_configuration_resolution_event_id === undefined
      ? {}
      : {
          frameConfigurationResolutionEventId:
            row.frame_configuration_resolution_event_id,
        }),
    specs: parsed.data,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

async function getSource<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
>({
  sql,
  providerProductId,
  category,
}: {
  sql: Sql;
  providerProductId: string;
  category: TCategory;
}): Promise<ProviderProductStructuredSpecSource<TCategory> | null> {
  const rows = (await sql`
    select
      id,
      provider_product_id,
      category,
      source_version,
      revision,
      current_extraction_id,
      source_snapshot_id,
      frame_configuration_resolution_event_id,
      specs,
      created_by,
      created_at,
      updated_at
    from private.provider_product_structured_spec_sources
    where provider_product_id = ${providerProductId}
      and category = ${category}
    limit 1
  `) as SourceRow[];

  return rows[0] ? rowToSource(rows[0], category) : null;
}

export async function saveProviderProductStructuredSpecSourceInTransaction<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
>({
  transaction,
  input,
}: {
  transaction: TransactionSql;
  input: SaveProviderProductStructuredSpecSourceRepositoryInput<TCategory>;
}) {
    const productRows = (await transaction`
      select id, provider, external_product_id, last_snapshot_id, classification_category
      from private.provider_products
      where id = ${input.providerProductId}
      for update
    `) as Array<{
      id: string;
      provider: string;
      external_product_id: string;
      last_snapshot_id: string;
      classification_category: string | null;
    }>;

    if (!productRows[0]) {
      throw new ProviderProductStructuredSpecSourceError(
        "provider-product-not-found",
        "Le produit fournisseur est introuvable.",
      );
    }

    const product = productRows[0];

    if (input.expectedSourceContext) {
      if (
        product.classification_category !== input.category ||
        product.last_snapshot_id !== input.expectedSourceContext.sourceSnapshotId
      ) {
        throw new ProviderProductStructuredSpecSourceError(
          "stale-source",
          "La source fournisseur a changé. Rechargez la fiche Review avant de confirmer les spécifications.",
        );
      }

      const automaticExtractionRows = (await transaction`
        select id
        from private.provider_product_spec_extractions
        where id = ${input.expectedSourceContext.automaticExtractionId}
          and provider_product_id = ${input.providerProductId}
          and category = ${input.category}
          and extraction_origin = 'automatic'
          and extractor_version = ${input.extractorVersion}
        limit 1
      `) as Array<{ id: string }>;

      if (!automaticExtractionRows[0]) {
        throw new ProviderProductStructuredSpecSourceError(
          "stale-source",
          "L’extraction automatique a changé. Rechargez la fiche Review avant de confirmer les spécifications.",
        );
      }
    }

    if (input.sourceSnapshotId) {
      const snapshotRows = (await transaction`
        select id
        from private.provider_product_snapshots
        where id = ${input.sourceSnapshotId}
          and provider = ${productRows[0].provider}
          and external_product_id = ${productRows[0].external_product_id}
        limit 1
      `) as Array<{ id: string }>;

      if (!snapshotRows[0]) {
        throw new ProviderProductStructuredSpecSourceError(
          "invalid-input",
          "L’observation fournisseur ne correspond pas au produit.",
        );
      }
    }

    if (
      input.category === "frame" &&
      input.frameConfigurationResolutionEventId
    ) {
      const resolutionEventRows = (await transaction`
        select event.id
        from private.provider_product_frame_configuration_resolutions resolution
        join private.provider_product_frame_configuration_resolution_events event
          on event.provider_product_id = resolution.provider_product_id
          and event.revision = resolution.revision
        where resolution.provider_product_id = ${input.providerProductId}
          and event.id = ${input.frameConfigurationResolutionEventId}
          and resolution.source_snapshot_id = ${product.last_snapshot_id}
          and resolution.analyzer_version = ${FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION}
        limit 1
      `) as Array<{ id: string }>;

      if (!resolutionEventRows[0]) {
        throw new ProviderProductStructuredSpecSourceError(
          "stale-source",
          "La résolution commerciale Frame a changé. Rechargez la fiche Review avant de confirmer les spécifications.",
        );
      }
    }

    const specs = transaction.json(input.draft as unknown as JSONValue);
    const extractionSpecs = transaction.json(
      input.extractionSpecs as unknown as JSONValue,
    );

    const existingRows = (await transaction`
      select
        id,
        provider_product_id,
        category,
        source_version,
        revision,
        current_extraction_id,
        source_snapshot_id,
        frame_configuration_resolution_event_id,
        specs,
        created_by,
        created_at,
        updated_at
      from private.provider_product_structured_spec_sources
      where provider_product_id = ${input.providerProductId}
        and category = ${input.category}
      for update
    `) as SourceRow[];
    const existingRow = existingRows[0];

    if (
      input.expectedSourceContext &&
      (existingRow?.revision ?? null) !==
        input.expectedSourceContext.structuredSourceRevision
    ) {
      throw new ProviderProductStructuredSpecSourceError(
        "stale-source",
        "La source structurée a changé. Rechargez la fiche Review avant de confirmer les spécifications.",
      );
    }

    if (existingRow?.current_extraction_id && !input.forceRevision) {
      const existingSpecs = transaction.json(existingRow.specs as JSONValue);
      const unchangedRows = (await transaction`
        select
          ${existingSpecs}::jsonb = ${specs}::jsonb
          and ${existingRow.source_version} = ${input.sourceVersion}
          and ${existingRow.source_snapshot_id} is not distinct from ${input.sourceSnapshotId}
          and ${existingRow.frame_configuration_resolution_event_id ?? null}
            is not distinct from ${input.frameConfigurationResolutionEventId ?? null}
          as unchanged
      `) as Array<{ unchanged: boolean }>;

      if (unchangedRows[0]?.unchanged) {
        return Object.freeze({
          source: rowToSource(existingRow, input.category),
          extractionId: existingRow.current_extraction_id,
          extractorVersion: input.extractorVersion,
          changed: false,
        });
      }
    }

    const extractionRows = (await transaction`
      insert into private.provider_product_spec_extractions (
        provider_product_id,
        extractor_version,
        extraction_origin,
        category,
        specs,
        extracted_at,
        created_at,
        updated_at
      ) values (
        ${input.providerProductId},
        ${input.extractorVersion},
        'structured-source',
        ${input.category},
        ${extractionSpecs},
        ${input.extractedAt},
        ${input.extractedAt},
        ${input.extractedAt}
      )
      returning id
    `) as Array<{ id: string }>;
    const extractionId = extractionRows[0]?.id;

    if (!extractionId) {
      throw new ProviderProductStructuredSpecSourceError(
        "repository-error",
        "Création de l’extraction impossible.",
      );
    }

    const sourceRows = (await transaction`
      insert into private.provider_product_structured_spec_sources (
        provider_product_id,
        category,
        source_version,
        revision,
        current_extraction_id,
        source_snapshot_id,
        frame_configuration_resolution_event_id,
        specs,
        created_by,
        updated_at
      ) values (
        ${input.providerProductId},
        ${input.category},
        ${input.sourceVersion},
        1,
        ${extractionId},
        ${input.sourceSnapshotId},
        ${input.frameConfigurationResolutionEventId ?? null},
        ${specs},
        ${input.createdBy},
        ${input.extractedAt}
      )
      on conflict (provider_product_id, category) do update set
        source_version = excluded.source_version,
        revision = private.provider_product_structured_spec_sources.revision + 1,
        current_extraction_id = excluded.current_extraction_id,
        source_snapshot_id = excluded.source_snapshot_id,
        frame_configuration_resolution_event_id = excluded.frame_configuration_resolution_event_id,
        specs = excluded.specs,
        created_by = excluded.created_by,
        updated_at = excluded.updated_at
      returning
        id,
        provider_product_id,
        category,
        source_version,
        revision,
        current_extraction_id,
        source_snapshot_id,
        frame_configuration_resolution_event_id,
        specs,
        created_by,
        created_at,
        updated_at
    `) as SourceRow[];
    const sourceRow = sourceRows[0];

    if (!sourceRow) {
      throw new ProviderProductStructuredSpecSourceError(
        "repository-error",
        "Sauvegarde de la source structurée impossible.",
      );
    }

    await transaction`
      insert into private.provider_product_structured_spec_source_events (
        provider_product_id,
        structured_spec_source_id,
        extraction_id,
        source_snapshot_id,
        frame_configuration_resolution_event_id,
        category,
        source_version,
        revision,
        specs,
        created_by,
        created_at
      ) values (
        ${input.providerProductId},
        ${sourceRow.id},
        ${extractionId},
        ${input.sourceSnapshotId},
        ${input.frameConfigurationResolutionEventId ?? null},
        ${input.category},
        ${input.sourceVersion},
        ${sourceRow.revision},
        ${specs},
        ${input.createdBy},
        ${input.extractedAt}
      )
    `;

  return Object.freeze({
      source: rowToSource(sourceRow, input.category),
      extractionId,
      extractorVersion: input.extractorVersion,
      changed: true,
    });
}

async function saveSourceAndExtraction<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
>({
  sql,
  input,
}: {
  sql: Sql;
  input: SaveProviderProductStructuredSpecSourceRepositoryInput<TCategory>;
}) {
  return sql.begin((transaction) =>
    saveProviderProductStructuredSpecSourceInTransaction({
      transaction,
      input,
    }),
  );
}

export function createPostgresProviderProductStructuredSpecSourceRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderProductStructuredSpecSourceRepository {
  const repository: ProviderProductStructuredSpecSourceRepository = {
    async getSource(providerProductId, category) {
      try {
        return await getSource({ sql, providerProductId, category });
      } catch (error) {
        throw toSafeProviderProductStructuredSpecSourceRepositoryError(
          error,
          "Lecture de la source structurée impossible.",
        );
      }
    },

    async saveSourceAndExtraction(input) {
      try {
        return await saveSourceAndExtraction({ sql, input });
      } catch (error) {
        throw toSafeProviderProductStructuredSpecSourceRepositoryError(
          error,
          "Sauvegarde de la source structurée impossible.",
        );
      }
    },

    getFcEscStackSource(providerProductId) {
      return repository.getSource(providerProductId, "fc-esc-stack");
    },

    saveFcEscStackSourceAndExtraction(input) {
      return repository.saveSourceAndExtraction({
        ...input,
        category: "fc-esc-stack",
        sourceVersion: "fc-esc-stack-draft-v1",
      });
    },
  };

  return repository;
}
