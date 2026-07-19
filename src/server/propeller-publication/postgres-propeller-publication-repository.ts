import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { PropellerSpecifications } from "../../features/catalog/propeller-specifications";
import type {
  PostgresComponentPublicationRepositoryConfiguration,
} from "../component-publication/postgres-component-publication-types";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  PropellerPublicationError,
  toSafePropellerPublicationRepositoryError,
} from "./propeller-publication-errors";
import {
  parsePropellerPublicationPublicSpecifications,
  toPropellerPublicationReadinessSource,
} from "./postgres-propeller-publication-mappers";
import type {
  PropellerPublicationRepository,
  PropellerPublicationTransaction,
} from "./propeller-publication-types";

const configuration = {
  category: "propeller",
  parsePublicSpecifications: parsePropellerPublicationPublicSpecifications,
  messages: {
    transaction: "Transaction de publication propeller impossible.",
    lockProviderProduct: "Verrouillage du produit fournisseur impossible.",
    readSource:
      "Lecture des données de readiness de publication impossible.",
    readCategory: "Lecture de la catégorie publique impossible.",
    readSlugConflict: "Lecture du slug du composant public impossible.",
    createComponent: "Création du composant public impossible.",
    invalidSource:
      "Données PostgreSQL de readiness de publication incohérentes.",
    incompleteClassification:
      "Classification PostgreSQL de readiness de publication incomplète.",
    incompleteExtraction:
      "Extraction PostgreSQL de readiness de publication incomplète.",
    sourceIdentityMismatch:
      "Identité PostgreSQL du produit fournisseur propeller incohérente.",
    invalidCategory: "Catégorie publique propeller incohérente.",
    invalidSlugConflict: "Slug de composant public incohérent.",
    invalidComponent: "Composant public propeller incohérent.",
  },
  errors: {
    invalidDatabaseData(message) {
      return new PropellerPublicationError("invalid-database-data", message);
    },
    slugConflict() {
      return new PropellerPublicationError(
        "slug-conflict",
        "Un composant public utilise déjà ce slug.",
      );
    },
    componentInsertFailed() {
      return new PropellerPublicationError(
        "repository-error",
        "Création du composant public impossible.",
      );
    },
    toSafeError: toSafePropellerPublicationRepositoryError,
  },
  createCategoryTransaction({ commonTransaction }) {
    return {
      ...commonTransaction,
      readinessRepository: {
        async getPropellerReadinessSource(input) {
          const source =
            await commonTransaction.getProviderProductPublicationSource(input);

          return source
            ? toPropellerPublicationReadinessSource(source)
            : null;
        },
      },
    };
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "propeller",
  PropellerSpecifications,
  PropellerPublicationTransaction
>;

export function createPostgresPropellerPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): PropellerPublicationRepository {
  return createPostgresComponentPublicationRepository({
    config,
    sql,
    configuration,
  });
}

export function createPostgresPropellerPublicationTransactionRepository({
  config,
  transaction,
}: {
  config: ProductIngestionDatabaseConfig;
  transaction: TransactionSql;
}): PropellerPublicationRepository {
  void config;

  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration,
  });
}
