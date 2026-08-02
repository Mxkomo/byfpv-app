import "server-only";

import postgres, { type JSONValue, type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION,
  type FrameCommercialConfiguration,
} from "../aliexpress-frame-ingestion/frame-variant-ambiguity";
import { analyzeFrameReviewVariants } from "../provider-product-review/provider-product-frame-review-preparation";
import {
  FrameCommercialConfigurationResolutionError,
  isFrameCommercialConfiguration,
} from "./frame-commercial-configuration-resolution";
import type {
  FrameCommercialConfigurationResolution,
  FrameCommercialConfigurationResolutionEvent,
  FrameCommercialConfigurationResolutionRepository,
} from "./frame-commercial-configuration-resolution-types";

type ResolutionRow = {
  provider_product_id: string;
  selected_configuration: string;
  detected_configurations: unknown;
  source_snapshot_id: string;
  analyzer_version: string;
  revision: number;
  created_by: string;
  created_at: Date;
  updated_at: Date;
  event_id: string;
  event_created_at: Date;
};

function parseConfigurations(value: unknown): FrameCommercialConfiguration[] {
  if (
    !Array.isArray(value) ||
    value.some((item) => !isFrameCommercialConfiguration(item))
  ) {
    throw new FrameCommercialConfigurationResolutionError(
      "repository-error",
      "La résolution commerciale Frame enregistrée est invalide.",
    );
  }

  return [...new Set(value)].sort() as FrameCommercialConfiguration[];
}

function rowToResolution(row: ResolutionRow): FrameCommercialConfigurationResolution {
  if (!isFrameCommercialConfiguration(row.selected_configuration)) {
    throw new FrameCommercialConfigurationResolutionError(
      "repository-error",
      "La configuration commerciale Frame enregistrée est invalide.",
    );
  }

  const detectedConfigurations = parseConfigurations(
    row.detected_configurations,
  );
  const currentEvent: FrameCommercialConfigurationResolutionEvent =
    Object.freeze({
      id: row.event_id,
      providerProductId: row.provider_product_id,
      revision: row.revision,
      selectedConfiguration: row.selected_configuration,
      detectedConfigurations,
      sourceSnapshotId: row.source_snapshot_id,
      analyzerVersion: row.analyzer_version,
      createdBy: row.created_by,
      createdAt: row.event_created_at,
    });

  return Object.freeze({
    providerProductId: row.provider_product_id,
    selectedConfiguration: row.selected_configuration,
    detectedConfigurations,
    sourceSnapshotId: row.source_snapshot_id,
    analyzerVersion: row.analyzer_version,
    revision: row.revision,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    currentEvent,
  });
}

function safeError(error: unknown) {
  if (error instanceof FrameCommercialConfigurationResolutionError) {
    return error;
  }

  return new FrameCommercialConfigurationResolutionError(
    "repository-error",
    "La résolution commerciale Frame est indisponible.",
  );
}

export function createPostgresFrameCommercialConfigurationResolutionRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): FrameCommercialConfigurationResolutionRepository {
  return {
    async getCurrentResolution(providerProductId) {
      try {
        const rows = (await sql`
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
          where resolution.provider_product_id = ${providerProductId}
          limit 1
        `) as ResolutionRow[];

        return rows[0] ? rowToResolution(rows[0]) : null;
      } catch (error) {
        throw safeError(error);
      }
    },

    async saveResolution(input) {
      try {
        return await sql.begin(async (transaction) => {
          const productRows = (await transaction`
            select
              id,
              title,
              last_snapshot_id,
              classification_category,
              classification_confidence,
              classification_score,
              classification_version
            from private.provider_products
            where id = ${input.providerProductId}
            for update
          `) as Array<{
            id: string;
            title: string | null;
            last_snapshot_id: string;
            classification_category: string | null;
            classification_confidence: string | null;
            classification_score: number | null;
            classification_version: string | null;
          }>;
          const product = productRows[0];

          if (!product || product.classification_category !== "frame") {
            throw new FrameCommercialConfigurationResolutionError(
              "unavailable",
              "Le produit Frame est introuvable ou indisponible.",
            );
          }

          const analysis = analyzeFrameReviewVariants({
            title: product.title,
            classification: {
              category: product.classification_category,
              confidence: product.classification_confidence,
              score: product.classification_score,
              version: product.classification_version,
            },
          });
          const detected = analysis.detectedCommercialConfigurations;

          if (
            detected.length < 2 ||
            !analysis.ambiguities.includes(
              "multiple-commercial-frame-configurations",
            )
          ) {
            throw new FrameCommercialConfigurationResolutionError(
              "no-commercial-ambiguity",
              "Aucune ambiguïté commerciale Frame ne nécessite de résolution.",
            );
          }
          if (!detected.includes(input.selectedConfiguration)) {
            throw new FrameCommercialConfigurationResolutionError(
              "invalid-selection",
              "La configuration choisie ne fait pas partie des configurations détectées.",
            );
          }
          if (product.last_snapshot_id !== input.expectedSourceSnapshotId) {
            throw new FrameCommercialConfigurationResolutionError(
              "stale-snapshot",
              "Les données fournisseur ont changé. Rechargez la fiche Review.",
            );
          }

          const currentRows = (await transaction`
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
            where resolution.provider_product_id = ${input.providerProductId}
            for update of resolution
          `) as ResolutionRow[];
          const current = currentRows[0]
            ? rowToResolution(currentRows[0])
            : null;
          const identical = Boolean(
            current &&
              current.selectedConfiguration === input.selectedConfiguration &&
              current.sourceSnapshotId === product.last_snapshot_id &&
              current.analyzerVersion ===
                FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION &&
              JSON.stringify(current.detectedConfigurations) ===
                JSON.stringify(detected),
          );

          if (identical && current) {
            return Object.freeze({ changed: false, resolution: current });
          }
          if (
            (current?.revision ?? null) !== input.expectedResolutionRevision
          ) {
            throw new FrameCommercialConfigurationResolutionError(
              "stale-resolution",
              "La résolution commerciale a changé. Rechargez la fiche Review.",
            );
          }

          const revision = (current?.revision ?? 0) + 1;
          const detectedJson = transaction.json(detected as unknown as JSONValue);
          const eventRows = (await transaction`
            insert into private.provider_product_frame_configuration_resolution_events (
              provider_product_id,
              revision,
              selected_configuration,
              detected_configurations,
              source_snapshot_id,
              analyzer_version,
              created_by,
              created_at
            ) values (
              ${input.providerProductId},
              ${revision},
              ${input.selectedConfiguration},
              ${detectedJson},
              ${product.last_snapshot_id},
              ${FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION},
              ${input.createdBy},
              ${input.resolvedAt}
            )
            returning id, created_at
          `) as Array<{ id: string; created_at: Date }>;
          const event = eventRows[0];

          if (!event) {
            throw new FrameCommercialConfigurationResolutionError(
              "repository-error",
              "Création de l’événement de résolution impossible.",
            );
          }

          const resolutionRows = (await transaction`
            insert into private.provider_product_frame_configuration_resolutions (
              provider_product_id,
              selected_configuration,
              detected_configurations,
              source_snapshot_id,
              analyzer_version,
              revision,
              created_by,
              created_at,
              updated_at
            ) values (
              ${input.providerProductId},
              ${input.selectedConfiguration},
              ${detectedJson},
              ${product.last_snapshot_id},
              ${FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION},
              ${revision},
              ${input.createdBy},
              ${input.resolvedAt},
              ${input.resolvedAt}
            )
            on conflict (provider_product_id) do update set
              selected_configuration = excluded.selected_configuration,
              detected_configurations = excluded.detected_configurations,
              source_snapshot_id = excluded.source_snapshot_id,
              analyzer_version = excluded.analyzer_version,
              revision = excluded.revision,
              created_by = excluded.created_by,
              updated_at = excluded.updated_at
            returning
              provider_product_id,
              selected_configuration,
              detected_configurations,
              source_snapshot_id,
              analyzer_version,
              revision,
              created_by,
              created_at,
              updated_at
          `) as Array<Omit<ResolutionRow, "event_id" | "event_created_at">>;
          const row = resolutionRows[0];

          if (!row) {
            throw new FrameCommercialConfigurationResolutionError(
              "repository-error",
              "Sauvegarde de la résolution commerciale impossible.",
            );
          }

          return Object.freeze({
            changed: true,
            resolution: rowToResolution({
              ...row,
              event_id: event.id,
              event_created_at: event.created_at,
            }),
          });
        });
      } catch (error) {
        throw safeError(error);
      }
    },
  };
}
