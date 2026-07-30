import "server-only";

import postgres, { type Sql } from "postgres";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  ProviderProductPublicationError,
  toSafeProviderProductPublicationRepositoryError,
} from "./provider-product-publication-errors";
import {
  parseProviderProductPublicationUiStateRow,
  type ProviderProductPublicationUiState,
} from "./provider-product-publication-ui-state";
import type { ProviderProductPublicationStatus } from "./provider-product-publication-types";

export type ProviderProductPublicationReadModel = {
  getPublicationUiState(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublicationUiState>;
};

type PublicationUiStateRow = {
  publication_id: string;
  publication_status: ProviderProductPublicationStatus;
  public_component_id: string | null;
  public_component_slug: string | null;
  public_component_category_slug: BuilderComponentRouteSlug | null;
  public_bundle_id: string | null;
  public_bundle_type: string | null;
  public_bundle_slug: string | null;
  public_bundle_catalog_status: string | null;
  public_bundle_withdrawn_at: Date | null;
  publication_withdrawn_at: Date | null;
};

export function createPostgresProviderProductPublicationReadModel({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderProductPublicationReadModel {
  return {
    async getPublicationUiState(input) {
      const providerProductId = input.providerProductId.trim();

      if (!providerProductId) {
        throw new ProviderProductPublicationError(
          "invalid-input",
          "Identifiant fournisseur invalide.",
        );
      }

      try {
        const rows = (await sql`
          select
            publication.id as publication_id,
            publication.publication_status,
            publication.public_component_id,
            component.slug as public_component_slug,
            category.slug as public_component_category_slug,
            publication.public_bundle_id,
            bundle.bundle_type as public_bundle_type,
            bundle.slug as public_bundle_slug,
            bundle.catalog_status as public_bundle_catalog_status,
            bundle.withdrawn_at as public_bundle_withdrawn_at,
            publication.withdrawn_at as publication_withdrawn_at
          from private.provider_product_publications publication
          left join public.components component
            on component.id = publication.public_component_id
          left join public.component_categories category
            on category.id = component.category_id
          left join public.component_bundles bundle
            on bundle.id = publication.public_bundle_id
          where publication.provider_product_id = ${providerProductId}
        `) as PublicationUiStateRow[];

        if (rows.length > 1) {
          throw new ProviderProductPublicationError(
            "repository-error",
            "Plusieurs publications fournisseur trouvées.",
          );
        }

        const row = rows[0];

        if (!row) {
          return {
            kind: "none",
            fcEscStackPublication: { state: "not-published" },
          };
        }

        return parseProviderProductPublicationUiStateRow(row);
      } catch (error) {
        throw toSafeProviderProductPublicationRepositoryError(
          error,
          "Lecture de l'état de publication impossible.",
        );
      }
    },
  };
}
