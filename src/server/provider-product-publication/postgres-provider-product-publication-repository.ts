import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import {
  ProviderProductPublicationError,
  toSafeProviderProductPublicationRepositoryError,
} from "./provider-product-publication-errors";
import type {
  ChangeProviderProductPublicationRepositoryInput,
  ProviderProductPublication,
  ProviderProductPublicationEvent,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
  ProviderProductPublicationStatus,
} from "./provider-product-publication-types";

type QueryExecutor = Sql | TransactionSql;

type PublicationRow = {
  id: string;
  provider_product_id: string;
  public_component_id: string | null;
  publication_status: ProviderProductPublicationStatus;
  created_at: Date;
  updated_at: Date;
  published_at: Date | null;
  withdrawn_at: Date | null;
};

type PublicationEventRow = {
  id: string;
  publication_id: string;
  provider_product_id: string;
  previous_status: ProviderProductPublicationStatus | null;
  next_status: ProviderProductPublicationStatus;
  previous_public_component_id: string | null;
  next_public_component_id: string | null;
  note: string | null;
  created_at: Date;
};

type ProviderProductRow = {
  id: string;
  review_status: ProviderProductReviewStatus;
  reviewed_category: BuilderComponentRouteSlug | null;
};

type PublicComponentRow = {
  id: string;
  category_slug: BuilderComponentRouteSlug;
};

function toPublication(row: PublicationRow): ProviderProductPublication {
  return {
    id: row.id,
    providerProductId: row.provider_product_id,
    publicComponentId: row.public_component_id,
    publicationStatus: row.publication_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
    withdrawnAt: row.withdrawn_at,
  };
}

function toEvent(row: PublicationEventRow): ProviderProductPublicationEvent {
  return {
    id: row.id,
    publicationId: row.publication_id,
    providerProductId: row.provider_product_id,
    previousStatus: row.previous_status,
    nextStatus: row.next_status,
    previousPublicComponentId: row.previous_public_component_id,
    nextPublicComponentId: row.next_public_component_id,
    note: row.note,
    createdAt: row.created_at,
  };
}

function getLinkValue({
  input,
  existing,
}: {
  input: ChangeProviderProductPublicationRepositoryInput;
  existing: PublicationRow | null;
}) {
  switch (input.publicComponentLinkChange.mode) {
    case "replace":
      return input.publicComponentLinkChange.value;
    case "clear":
      return null;
    case "preserve":
      return existing?.public_component_id ?? null;
  }
}

async function getPublicComponent({
  transaction,
  publicComponentId,
}: {
  transaction: TransactionSql;
  publicComponentId: string;
}) {
  const rows = (await transaction`
    select
      component.id,
      category.slug as category_slug
    from public.components component
    join public.component_categories category
      on category.id = component.category_id
    where component.id = ${publicComponentId}
    limit 1
  `) as PublicComponentRow[];

  return rows[0] ?? null;
}

async function assertCanUsePublicComponent({
  transaction,
  publicComponentId,
}: {
  transaction: TransactionSql;
  publicComponentId: string | null;
}) {
  if (!publicComponentId) {
    return null;
  }

  const component = await getPublicComponent({
    transaction,
    publicComponentId,
  });

  if (!component) {
    throw new ProviderProductPublicationError(
      "not-found",
      "Composant public introuvable.",
    );
  }

  return component;
}

function assertCanPublish({
  product,
  publicComponentId,
  component,
}: {
  product: ProviderProductRow;
  publicComponentId: string | null;
  component: PublicComponentRow | null;
}) {
  if (product.review_status !== "approved") {
    throw new ProviderProductPublicationError(
      "invalid-input",
      "Le produit fournisseur doit être approuvé avant publication.",
    );
  }

  if (!product.reviewed_category) {
    throw new ProviderProductPublicationError(
      "invalid-input",
      "La catégorie revue est requise avant publication.",
    );
  }

  if (!publicComponentId) {
    throw new ProviderProductPublicationError(
      "invalid-input",
      "Un composant public est requis pour publier.",
    );
  }

  if (!component) {
    throw new ProviderProductPublicationError(
      "not-found",
      "Composant public introuvable.",
    );
  }

  if (component.category_slug !== product.reviewed_category) {
    throw new ProviderProductPublicationError(
      "invalid-input",
      "La catégorie du composant public ne correspond pas à la catégorie revue.",
    );
  }
}

function getNextDates({
  input,
  existing,
}: {
  input: ChangeProviderProductPublicationRepositoryInput;
  existing: PublicationRow | null;
}) {
  switch (input.nextStatus) {
    case "unpublished":
      return {
        publishedAt: null,
        withdrawnAt: null,
      };
    case "published":
      return {
        publishedAt: input.changedAt,
        withdrawnAt: null,
      };
    case "withdrawn":
      return {
        publishedAt: existing?.published_at ?? null,
        withdrawnAt: input.changedAt,
      };
  }
}

function getRequiredPublicationRow(rows: PublicationRow[], message: string) {
  const row = rows[0];

  if (!row) {
    throw new ProviderProductPublicationError("repository-error", message);
  }

  return row;
}

function getRequiredEventId(rows: Array<{ id: string }>, message: string) {
  const id = rows[0]?.id;

  if (!id) {
    throw new ProviderProductPublicationError("repository-error", message);
  }

  return id;
}

async function insertEvent({
  transaction,
  publication,
  existing,
  input,
  nextPublicComponentId,
}: {
  transaction: TransactionSql;
  publication: PublicationRow;
  existing: PublicationRow | null;
  input: ChangeProviderProductPublicationRepositoryInput;
  nextPublicComponentId: string | null;
}) {
  const rows = (await transaction`
    insert into private.provider_product_publication_events (
      publication_id,
      provider_product_id,
      previous_status,
      next_status,
      previous_public_component_id,
      next_public_component_id,
      note,
      created_at
    )
    values (
      ${publication.id},
      ${input.providerProductId},
      ${existing?.publication_status ?? null},
      ${input.nextStatus},
      ${existing?.public_component_id ?? null},
      ${nextPublicComponentId},
      ${input.note},
      ${input.changedAt}
    )
    returning id
  `) as Array<{ id: string }>;

  return getRequiredEventId(
    rows,
    "Création de l’événement de publication impossible.",
  );
}

async function changePublicationStatusInTransaction(
  transaction: TransactionSql,
  input: ChangeProviderProductPublicationRepositoryInput,
): Promise<ProviderProductPublicationResult> {
  if (
    input.nextStatus !== "unpublished" &&
    input.publicComponentLinkChange.mode === "clear"
  ) {
    throw new ProviderProductPublicationError(
      "invalid-input",
      "La liaison composant ne peut être supprimée que pour unpublished.",
    );
  }

  const productRows = (await transaction`
    select id, review_status, reviewed_category
    from private.provider_products
    where id = ${input.providerProductId}
    for update
  `) as ProviderProductRow[];
  const product = productRows[0];

  if (!product) {
    throw new ProviderProductPublicationError(
      "not-found",
      "Produit fournisseur introuvable.",
    );
  }

  const publicationRows = (await transaction`
    select
      id,
      provider_product_id,
      public_component_id,
      publication_status,
      created_at,
      updated_at,
      published_at,
      withdrawn_at
    from private.provider_product_publications
    where provider_product_id = ${input.providerProductId}
    for update
  `) as PublicationRow[];
  const existing = publicationRows[0] ?? null;
  const nextPublicComponentId = getLinkValue({ input, existing });
  const component = await assertCanUsePublicComponent({
    transaction,
    publicComponentId: nextPublicComponentId,
  });

  if (input.nextStatus === "published") {
    assertCanPublish({
      product,
      publicComponentId: nextPublicComponentId,
      component,
    });
  }

  if (
    existing &&
    existing.publication_status === input.nextStatus &&
    existing.public_component_id === nextPublicComponentId
  ) {
    return {
      providerProductId: input.providerProductId,
      publicationId: existing.id,
      previousStatus: existing.publication_status,
      currentStatus: existing.publication_status,
      previousPublicComponentId: existing.public_component_id,
      currentPublicComponentId: existing.public_component_id,
      changed: false,
      eventId: null,
    };
  }

  const dates = getNextDates({ input, existing });
  const changedRows = existing
    ? ((await transaction`
        update private.provider_product_publications
        set
          public_component_id = ${nextPublicComponentId},
          publication_status = ${input.nextStatus},
          updated_at = ${input.changedAt},
          published_at = ${dates.publishedAt},
          withdrawn_at = ${dates.withdrawnAt}
        where id = ${existing.id}
        returning
          id,
          provider_product_id,
          public_component_id,
          publication_status,
          created_at,
          updated_at,
          published_at,
          withdrawn_at
      `) as PublicationRow[])
    : ((await transaction`
        insert into private.provider_product_publications (
          provider_product_id,
          public_component_id,
          publication_status,
          created_at,
          updated_at,
          published_at,
          withdrawn_at
        )
        values (
          ${input.providerProductId},
          ${nextPublicComponentId},
          ${input.nextStatus},
          ${input.changedAt},
          ${input.changedAt},
          ${dates.publishedAt},
          ${dates.withdrawnAt}
        )
        returning
          id,
          provider_product_id,
          public_component_id,
          publication_status,
          created_at,
          updated_at,
          published_at,
          withdrawn_at
      `) as PublicationRow[]);
  const changedPublication = getRequiredPublicationRow(
    changedRows,
    "Mutation de publication fournisseur impossible.",
  );
  const eventId = await insertEvent({
    transaction,
    publication: changedPublication,
    existing,
    input,
    nextPublicComponentId,
  });

  return {
    providerProductId: input.providerProductId,
    publicationId: changedPublication.id,
    previousStatus: existing?.publication_status ?? null,
    currentStatus: changedPublication.publication_status,
    previousPublicComponentId: existing?.public_component_id ?? null,
    currentPublicComponentId: changedPublication.public_component_id,
    changed: true,
    eventId,
  };
}

function createPostgresProviderProductPublicationRepositoryForExecutor({
  executor,
  changePublicationStatus,
}: {
  executor: QueryExecutor;
  changePublicationStatus(
    input: ChangeProviderProductPublicationRepositoryInput,
  ): Promise<ProviderProductPublicationResult>;
}): ProviderProductPublicationRepository {
  return {
    async getPublicationByProviderProductId(input) {
      try {
        const rows = (await executor`
          select
            id,
            provider_product_id,
            public_component_id,
            publication_status,
            created_at,
            updated_at,
            published_at,
            withdrawn_at
          from private.provider_product_publications
          where provider_product_id = ${input.providerProductId}
          limit 1
        `) as PublicationRow[];

        return rows[0] ? toPublication(rows[0]) : null;
      } catch (error) {
        throw toSafeProviderProductPublicationRepositoryError(
          error,
          "Lecture de la publication fournisseur impossible.",
        );
      }
    },

    async getPublicationById(input) {
      try {
        const rows = (await executor`
          select
            id,
            provider_product_id,
            public_component_id,
            publication_status,
            created_at,
            updated_at,
            published_at,
            withdrawn_at
          from private.provider_product_publications
          where id = ${input.publicationId}
          limit 1
        `) as PublicationRow[];

        return rows[0] ? toPublication(rows[0]) : null;
      } catch (error) {
        throw toSafeProviderProductPublicationRepositoryError(
          error,
          "Lecture de la publication fournisseur impossible.",
        );
      }
    },

    async getPublicationHistory(input) {
      try {
        const rows = (await executor`
          select
            id,
            publication_id,
            provider_product_id,
            previous_status,
            next_status,
            previous_public_component_id,
            next_public_component_id,
            note,
            created_at
          from private.provider_product_publication_events
          where publication_id = ${input.publicationId}
          order by created_at asc, id asc
        `) as PublicationEventRow[];

        return rows.map(toEvent);
      } catch (error) {
        throw toSafeProviderProductPublicationRepositoryError(
          error,
          "Lecture de l’historique de publication impossible.",
        );
      }
    },

    async changePublicationStatus(input) {
      try {
        return await changePublicationStatus(input);
      } catch (error) {
        throw toSafeProviderProductPublicationRepositoryError(
          error,
          "Mutation de publication fournisseur impossible.",
        );
      }
    },
  };
}

export function createPostgresProviderProductPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderProductPublicationRepository {
  return createPostgresProviderProductPublicationRepositoryForExecutor({
    executor: sql,
    changePublicationStatus(input) {
      return sql.begin((transaction) =>
        changePublicationStatusInTransaction(transaction, input),
      );
    },
  });
}

export function createPostgresProviderProductPublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): ProviderProductPublicationRepository {
  return createPostgresProviderProductPublicationRepositoryForExecutor({
    executor: transaction,
    changePublicationStatus(input) {
      return changePublicationStatusInTransaction(transaction, input);
    },
  });
}
