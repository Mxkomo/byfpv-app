import "server-only";

import postgres, {
  type JSONValue,
  type Sql,
  type TransactionSql,
} from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  FrameRepublicationError,
  FRAME_REPUBLICATION_ALIAS_REASON,
} from "./frame-republication";
import type {
  FrameRepublicationComponent,
  FrameRepublicationProduct,
  FrameRepublicationPublication,
  FrameRepublicationRepository,
  FrameRepublicationSnapshot,
  FrameRepublicationSource,
  FrameRepublicationTransaction,
} from "./frame-republication-types";
import type {
  FrameCommercialConfigurationResolution,
} from "../frame-commercial-configuration-resolution";

type Executor = Sql | TransactionSql;

type ProductRow = {
  id: string;
  title: string | null;
  review_status: string;
  reviewed_category: string | null;
  classification_category: string | null;
  classification_confidence: string | null;
  classification_score: number | null;
  classification_version: string | null;
  last_snapshot_id: string | null;
};

type PublicationRow = {
  id: string;
  provider_product_id: string;
  public_component_id: string | null;
  publication_status: string;
  structured_spec_source_event_id: string | null;
};

type ComponentRow = {
  id: string;
  category: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  specifications: unknown;
  price_cents: number | null;
  catalog_status: string;
  withdrawn_at: Date | null;
};

type ResolutionRow = {
  provider_product_id: string;
  selected_configuration: "dc" | "wide-x";
  detected_configurations: Array<"dc" | "wide-x">;
  source_snapshot_id: string;
  analyzer_version: string;
  revision: number;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  event_id: string;
  event_created_at: Date;
};

type SourceRow = {
  id: string;
  category: string;
  revision: number;
  source_snapshot_id: string | null;
  current_extraction_id: string | null;
  frame_configuration_resolution_event_id: string | null;
  specs: unknown;
};

type SourceDetailRow = {
  event_id: string | null;
  event_source_snapshot_id: string | null;
  extraction_id: string | null;
  extraction_category: string | null;
  extraction_origin: string | null;
  extractor_version: string | null;
  extraction_specs: unknown;
};

export const FRAME_REPUBLICATION_SLUG_LOCK_NAMESPACE =
  "byfpv:public-component-slug:v1:" as const;

function productFrom(row: ProductRow | undefined): FrameRepublicationProduct | null {
  return row
    ? {
        id: row.id,
        title: row.title,
        reviewStatus: row.review_status,
        reviewedCategory: row.reviewed_category,
        classificationCategory: row.classification_category,
        classificationConfidence: row.classification_confidence,
        classificationScore: row.classification_score,
        classificationVersion: row.classification_version,
        sourceSnapshotId: row.last_snapshot_id,
      }
    : null;
}

function publicationFrom(
  row: PublicationRow | undefined,
): FrameRepublicationPublication | null {
  return row
    ? {
        id: row.id,
        providerProductId: row.provider_product_id,
        publicComponentId: row.public_component_id,
        status: row.publication_status,
        structuredSpecSourceEventId: row.structured_spec_source_event_id,
      }
    : null;
}

function componentFrom(row: ComponentRow | undefined): FrameRepublicationComponent | null {
  return row
    ? {
        id: row.id,
        category: row.category,
        brand: row.brand,
        model: row.model,
        slug: row.slug,
        description: row.description,
        imageUrl: row.image_url,
        specifications: row.specifications,
        priceCents: row.price_cents,
        catalogStatus: row.catalog_status,
        withdrawnAt: row.withdrawn_at,
      }
    : null;
}

function resolutionFrom(
  row: ResolutionRow | undefined,
): FrameCommercialConfigurationResolution | null {
  if (!row) return null;
  const detectedConfigurations = [...new Set(row.detected_configurations)].sort();
  return {
    providerProductId: row.provider_product_id,
    selectedConfiguration: row.selected_configuration,
    detectedConfigurations,
    sourceSnapshotId: row.source_snapshot_id,
    analyzerVersion: row.analyzer_version,
    revision: row.revision,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    currentEvent: {
      id: row.event_id,
      providerProductId: row.provider_product_id,
      revision: row.revision,
      selectedConfiguration: row.selected_configuration,
      detectedConfigurations,
      sourceSnapshotId: row.source_snapshot_id,
      analyzerVersion: row.analyzer_version,
      createdBy: row.created_by,
      createdAt: row.event_created_at,
    },
  };
}

function sourceFrom(
  source: SourceRow | undefined,
  detail: SourceDetailRow | undefined,
): FrameRepublicationSource | null {
  if (!source) return null;
  return {
    id: source.id,
    category: source.category,
    revision: source.revision,
    sourceSnapshotId: source.source_snapshot_id,
    currentExtractionId: source.current_extraction_id,
    frameConfigurationResolutionEventId:
      source.frame_configuration_resolution_event_id,
    currentEventId: detail?.event_id ?? null,
    currentEventSourceSnapshotId: detail?.event_source_snapshot_id ?? null,
    specs: source.specs,
    extraction:
      detail?.extraction_id &&
      detail.extraction_category &&
      detail.extraction_origin &&
      detail.extractor_version
        ? {
            id: detail.extraction_id,
            category: detail.extraction_category,
            origin: detail.extraction_origin,
            extractorVersion: detail.extractor_version,
            // The extraction table has no snapshot column. Its snapshot lineage
            // is carried by the structured-source event that references it.
            sourceSnapshotId: detail.event_source_snapshot_id,
            specs: detail.extraction_specs,
          }
        : null,
  };
}

async function loadProduct(executor: Executor, providerProductId: string, lock: boolean) {
  const rows = lock
    ? ((await executor`
        select id, title, review_status, reviewed_category,
          classification_category, classification_confidence,
          classification_score, classification_version, last_snapshot_id
        from private.provider_products
        where id = ${providerProductId}
        for update
      `) as ProductRow[])
    : ((await executor`
        select id, title, review_status, reviewed_category,
          classification_category, classification_confidence,
          classification_score, classification_version, last_snapshot_id
        from private.provider_products
        where id = ${providerProductId}
      `) as ProductRow[]);
  return productFrom(rows[0]);
}

async function loadPublication(
  executor: Executor,
  providerProductId: string,
  publicationId: string | null,
  lock: boolean,
) {
  const rows = lock
    ? ((await executor`
        select id, provider_product_id, public_component_id,
          publication_status, structured_spec_source_event_id
        from private.provider_product_publications
        where provider_product_id = ${providerProductId}
          and id = ${publicationId}
        for update
      `) as PublicationRow[])
    : ((await executor`
        select id, provider_product_id, public_component_id,
          publication_status, structured_spec_source_event_id
        from private.provider_product_publications
        where provider_product_id = ${providerProductId}
        limit 1
      `) as PublicationRow[]);
  return publicationFrom(rows[0]);
}

async function loadComponent(
  executor: Executor,
  componentId: string | null,
  lock: boolean,
) {
  if (!componentId) return null;
  const rows = lock
    ? ((await executor`
        select component.id, category.slug as category, component.brand,
          component.model, component.slug, component.description,
          component.image_url, component.specifications, component.price_cents,
          component.catalog_status, component.withdrawn_at
        from public.components component
        join public.component_categories category on category.id = component.category_id
        where component.id = ${componentId}
        for update of component
      `) as ComponentRow[])
    : ((await executor`
        select component.id, category.slug as category, component.brand,
          component.model, component.slug, component.description,
          component.image_url, component.specifications, component.price_cents,
          component.catalog_status, component.withdrawn_at
        from public.components component
        join public.component_categories category on category.id = component.category_id
        where component.id = ${componentId}
      `) as ComponentRow[]);
  return componentFrom(rows[0]);
}

async function loadResolution(executor: Executor, providerProductId: string, lock: boolean) {
  if (lock) {
    await executor`
      select provider_product_id
      from private.provider_product_frame_configuration_resolutions
      where provider_product_id = ${providerProductId}
      for update
    `;
  }
  const rows = (await executor`
    select resolution.provider_product_id, resolution.selected_configuration,
      resolution.detected_configurations, resolution.source_snapshot_id,
      resolution.analyzer_version, resolution.revision, resolution.created_by,
      resolution.created_at, resolution.updated_at, event.id as event_id,
      event.created_at as event_created_at
    from private.provider_product_frame_configuration_resolutions resolution
    join private.provider_product_frame_configuration_resolution_events event
      on event.provider_product_id = resolution.provider_product_id
      and event.revision = resolution.revision
    where resolution.provider_product_id = ${providerProductId}
  `) as ResolutionRow[];
  return resolutionFrom(rows[0]);
}

async function loadSource(executor: Executor, providerProductId: string, lock: boolean) {
  const rows = lock
    ? ((await executor`
        select id, category, revision, source_snapshot_id,
          current_extraction_id, frame_configuration_resolution_event_id, specs
        from private.provider_product_structured_spec_sources
        where provider_product_id = ${providerProductId} and category = 'frame'
        for update
      `) as SourceRow[])
    : ((await executor`
        select id, category, revision, source_snapshot_id,
          current_extraction_id, frame_configuration_resolution_event_id, specs
        from private.provider_product_structured_spec_sources
        where provider_product_id = ${providerProductId} and category = 'frame'
      `) as SourceRow[]);
  const source = rows[0];
  if (!source) return null;
  const details = (await executor`
    select event.id as event_id,
      event.source_snapshot_id as event_source_snapshot_id,
      extraction.id as extraction_id,
      extraction.category as extraction_category,
      extraction.extraction_origin, extraction.extractor_version,
      extraction.specs as extraction_specs
    from private.provider_product_structured_spec_source_events event
    join private.provider_product_spec_extractions extraction
      on extraction.id = event.extraction_id
      and extraction.provider_product_id = event.provider_product_id
    where event.structured_spec_source_id = ${source.id}
      and event.provider_product_id = ${providerProductId}
      and event.revision = ${source.revision}
      and event.extraction_id = ${source.current_extraction_id}
  `) as SourceDetailRow[];
  return sourceFrom(source, details[0]);
}

async function loadCounts(executor: Executor, providerProductId: string, componentId: string | null) {
  const rows = await executor`
    select
      (select count(*)::int from private.provider_product_publications
        where provider_product_id = ${providerProductId}) as publication_count,
      (select count(*)::int from private.provider_product_publications
        where provider_product_id = ${providerProductId}
          and publication_status = 'published') as active_publication_count,
      (select count(*)::int
        from private.provider_product_publications publication
        join public.components component on component.id = publication.public_component_id
        where publication.provider_product_id = ${providerProductId}
          and component.catalog_status = 'active'
          and component.id is distinct from ${componentId}::uuid
      ) as other_active_linked_component_count
  ` as Array<{
    publication_count: number;
    active_publication_count: number;
    other_active_linked_component_count: number;
  }>;
  return rows[0] ?? {
    publication_count: 0,
    active_publication_count: 0,
    other_active_linked_component_count: 0,
  };
}

async function loadSnapshot({
  executor,
  providerProductId,
  publicationId,
  componentId,
  lock,
}: {
  executor: Executor;
  providerProductId: string;
  publicationId: string | null;
  componentId: string | null;
  lock: boolean;
}): Promise<FrameRepublicationSnapshot> {
  // L'ordre de ces lectures verrouillées constitue le contrat anti-deadlock.
  const product = await loadProduct(executor, providerProductId, lock);
  const publication = await loadPublication(executor, providerProductId, publicationId, lock);
  const effectiveComponentId = componentId ?? publication?.publicComponentId ?? null;
  const component = await loadComponent(executor, effectiveComponentId, lock);
  const resolution = await loadResolution(executor, providerProductId, lock);
  const source = await loadSource(executor, providerProductId, lock);
  const counts = await loadCounts(executor, providerProductId, effectiveComponentId);
  return {
    product,
    publication,
    component,
    resolution,
    source,
    publicationCount: counts.publication_count,
    activePublicationCount: counts.active_publication_count,
    otherActiveLinkedComponentCount: counts.other_active_linked_component_count,
  };
}

function createTransaction(transaction: TransactionSql): FrameRepublicationTransaction {
  return {
    lockRepublicationState(input) {
      return loadSnapshot({
        executor: transaction,
        providerProductId: input.providerProductId,
        publicationId: input.publicationId,
        componentId: input.publicComponentId,
        lock: true,
      });
    },
    async lockSlugNamespaces(slugs) {
      const ordered = [...new Set(slugs)].sort();
      for (const slug of ordered) {
        await transaction`
          select pg_advisory_xact_lock(
            hashtextextended(${FRAME_REPUBLICATION_SLUG_LOCK_NAMESPACE} || ${slug}, 0)
          )
        `;
      }
    },
    async findComponentBySlug(slug) {
      const rows = await transaction`
        select id from public.components where slug = ${slug} limit 1
      ` as Array<{ id: string }>;
      return rows[0] ?? null;
    },
    async findAlias(slug) {
      const rows = await transaction`
        select component_id from public.component_slug_aliases
        where alias_slug = ${slug} limit 1
      ` as Array<{ component_id: string }>;
      return rows[0] ? { componentId: rows[0].component_id } : null;
    },
    async findEquivalentRepublicationEvent(input) {
      const rows = await transaction`
        select id from private.provider_product_publication_events
        where publication_id = ${input.publicationId}
          and provider_product_id = ${input.providerProductId}
          and previous_status = 'withdrawn'
          and next_status = 'published'
          and previous_public_component_id = ${input.publicComponentId}
          and next_public_component_id = ${input.publicComponentId}
          and note = ${input.note}
        order by created_at desc, id desc
        limit 1
      ` as Array<{ id: string }>;
      return rows[0] ?? null;
    },
    async reactivate(input) {
      const componentRows = await transaction`
        update public.components
        set brand = ${input.brand}, model = ${input.model}, slug = ${input.newSlug},
          specifications = ${transaction.json(input.specifications as unknown as JSONValue)},
          catalog_status = 'active', withdrawn_at = null, updated_at = ${input.republishedAt}
        where id = ${input.publicComponentId}
          and catalog_status = 'withdrawn'
          and withdrawn_at is not null
        returning id
      ` as Array<{ id: string }>;
      if (componentRows.length !== 1) {
        throw new FrameRepublicationError("stale-component", "Le composant a changé.");
      }

      if (input.oldSlug !== input.newSlug) {
        await transaction`
          insert into public.component_slug_aliases (component_id, alias_slug, reason)
          values (${input.publicComponentId}, ${input.oldSlug}, ${FRAME_REPUBLICATION_ALIAS_REASON})
        `;
        await transaction`
          insert into private.public_component_identity_events (
            public_component_id, event_type, old_slug, new_slug, reason,
            created_by, created_at
          ) values (
            ${input.publicComponentId}, 'slug-renamed', ${input.oldSlug},
            ${input.newSlug}, ${FRAME_REPUBLICATION_ALIAS_REASON},
            ${input.createdBy}, ${input.republishedAt}
          )
        `;
      }

      const publicationRows = await transaction`
        update private.provider_product_publications
        set publication_status = 'published', published_at = ${input.republishedAt},
          withdrawn_at = null, updated_at = ${input.republishedAt},
          structured_spec_source_event_id = ${input.structuredSpecSourceEventId}
        where id = ${input.publicationId}
          and provider_product_id = ${input.providerProductId}
          and public_component_id = ${input.publicComponentId}
          and publication_status = 'withdrawn'
        returning id
      ` as Array<{ id: string }>;
      if (publicationRows.length !== 1) {
        throw new FrameRepublicationError("stale-publication", "La publication a changé.");
      }

      const eventRows = await transaction`
        insert into private.provider_product_publication_events (
          publication_id, provider_product_id, previous_status, next_status,
          previous_public_component_id, next_public_component_id, note, created_at
        ) values (
          ${input.publicationId}, ${input.providerProductId}, 'withdrawn', 'published',
          ${input.publicComponentId}, ${input.publicComponentId}, ${input.note},
          ${input.republishedAt}
        ) returning id
      ` as Array<{ id: string }>;
      const eventId = eventRows[0]?.id;
      if (!eventId) {
        throw new FrameRepublicationError("unavailable", "Événement de republication absent.");
      }
      return { eventId };
    },
  };
}

function safeError(error: unknown) {
  if (error instanceof FrameRepublicationError) return error;
  if (
    typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "23505"
  ) {
    return new FrameRepublicationError("identity-conflict", "Le slug public est déjà utilisé.");
  }
  return new FrameRepublicationError("unavailable", "Republication indisponible.");
}

export function createPostgresFrameRepublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): FrameRepublicationRepository {
  return {
    async getPreparationSnapshot(providerProductId) {
      try {
        return await loadSnapshot({
          executor: sql,
          providerProductId,
          publicationId: null,
          componentId: null,
          lock: false,
        });
      } catch (error) {
        throw safeError(error);
      }
    },
    async withTransaction(operation) {
      try {
        return await sql.begin((transaction) => operation(createTransaction(transaction))) as Awaited<ReturnType<typeof operation>>;
      } catch (error) {
        throw safeError(error);
      }
    },
  };
}
