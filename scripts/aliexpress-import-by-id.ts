import postgres from "postgres";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { AliExpressError } from "../src/server/aliexpress/aliexpress-errors";
import { AliExpressCategoryImportError } from "../src/server/aliexpress-category-ingestion/aliexpress-category-ingestion";
import { createPostgresAliExpressCategoryImportLookupRepository } from "../src/server/aliexpress-category-ingestion/postgres-aliexpress-category-import-lookup-repository";
import {
  assertLocalAliExpressFrameImportDatabase,
  createSafeAliExpressFrameImportSummary,
  runAliExpressFrameImport,
} from "../src/server/aliexpress-frame-ingestion/aliexpress-frame-ingestion";
import {
  assertLocalAliExpressFcEscStackImportDatabase,
  createSafeAliExpressFcEscStackImportSummary,
  runAliExpressFcEscStackImport,
} from "../src/server/aliexpress-fc-esc-stack-ingestion/aliexpress-fc-esc-stack-ingestion";
import {
  assertLocalAliExpressBatteryImportDatabase,
  createSafeAliExpressBatteryImportSummary,
  runAliExpressBatteryImport,
} from "../src/server/aliexpress-battery-ingestion/aliexpress-battery-ingestion";
import {
  assertLocalAliExpressFpvCameraImportDatabase,
  createSafeAliExpressFpvCameraImportSummary,
  runAliExpressFpvCameraImport,
} from "../src/server/aliexpress-fpv-camera-ingestion/aliexpress-fpv-camera-ingestion";
import {
  assertLocalAliExpressPropellerImportDatabase,
  createSafeAliExpressPropellerImportSummary,
  runAliExpressPropellerImport,
} from "../src/server/aliexpress-propeller-ingestion/aliexpress-propeller-ingestion";
import {
  assertLocalAliExpressVideoTransmitterImportDatabase,
  createSafeAliExpressVideoTransmitterImportSummary,
  runAliExpressVideoTransmitterImport,
} from "../src/server/aliexpress-video-transmitter-ingestion/aliexpress-video-transmitter-ingestion";
import {
  assertLocalAliExpressVideoAntennaImportDatabase,
  createSafeAliExpressVideoAntennaImportSummary,
  runAliExpressVideoAntennaImport,
} from "../src/server/aliexpress-video-antenna-ingestion/aliexpress-video-antenna-ingestion";
import {
  assertLocalAliExpressDigitalVtxSystemImportDatabase,
  createSafeAliExpressDigitalVtxSystemImportSummary,
  runAliExpressDigitalVtxSystemImport,
} from "../src/server/aliexpress-digital-vtx-system-ingestion/aliexpress-digital-vtx-system-ingestion";
import {
  assertLocalAliExpressRadioReceiverImportDatabase,
  createSafeAliExpressRadioReceiverImportSummary,
  runAliExpressRadioReceiverImport,
} from "../src/server/aliexpress-radio-receiver-ingestion/aliexpress-radio-receiver-ingestion";
import {
  assertLocalAliExpressEscImportDatabase,
  createSafeAliExpressEscImportSummary,
  runAliExpressEscImport,
} from "../src/server/aliexpress-esc-ingestion/aliexpress-esc-ingestion";
import {
  assertLocalAliExpressFlightControllerImportDatabase,
  createSafeAliExpressFlightControllerImportSummary,
  runAliExpressFlightControllerImport,
} from "../src/server/aliexpress-flight-controller-ingestion/aliexpress-flight-controller-ingestion";
import {
  assertLocalAliExpressGpsModuleImportDatabase,
  createSafeAliExpressGpsModuleImportSummary,
  runAliExpressGpsModuleImport,
} from "../src/server/aliexpress-gps-module-ingestion/aliexpress-gps-module-ingestion";
import {
  assertLocalAliExpressBuzzerImportDatabase,
  createSafeAliExpressBuzzerImportSummary,
  runAliExpressBuzzerImport,
} from "../src/server/aliexpress-buzzer-ingestion/aliexpress-buzzer-ingestion";
import {
  AliExpressMotorImportError,
  createSafeAliExpressMotorImportSummary,
  runAliExpressMotorImport,
} from "../src/server/aliexpress-motor-ingestion/aliexpress-motor-ingestion";
import { createPostgresProductClassificationRepository } from "../src/server/product-classification/postgres-product-classification-repository";
import { createAliExpressProductIdIngestionSource } from "../src/server/product-ingestion/aliexpress-product-id-ingestion-source";
import {
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
} from "../src/server/product-ingestion/database-config";
import { ProductIngestionError } from "../src/server/product-ingestion/product-ingestion-errors";
import { createPostgresProductIngestionRepository } from "../src/server/product-ingestion/postgres-product-ingestion-repository";
import { createPostgresProductSpecExtractionRepository } from "../src/server/product-spec-extraction/postgres-product-spec-repository";
import { createPostgresProviderMarketOfferRepository } from "../src/server/provider-market-offers/postgres-provider-market-offer-repository";
import { createPostgresProviderProductStructuredSpecSourceRepository } from "../src/server/provider-product-structured-spec-source/postgres-provider-product-structured-spec-source-repository";
import { createPostgresProviderProductVariantResolutionRepository } from "../src/server/provider-product-variants/postgres-provider-product-variant-resolution-repository";

const CATEGORIES = [
  "frame",
  "motor",
  "fc-esc-stack",
  "battery",
  "fpv-camera",
  "propeller",
  "video-transmitter",
  "video-antenna",
  "digital-vtx-system",
  "radio-receiver",
  "esc",
  "flight-controller",
  "gps-module",
  "buzzer",
] as const;
type Category = (typeof CATEGORIES)[number];

function loadLocalEnvironment() {
  for (const path of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(path);
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "";
      if (code !== "ENOENT") throw error;
    }
  }
}

function parseArgs(argv: readonly string[]) {
  let category: string | null = null;
  let productId: string | null = null;
  let market = "FR";
  let dryRun = false;
  let execute = false;
  let confirmLocalWrite = false;

  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--dry-run") {
      dryRun = true;
    } else if (flag === "--execute") {
      execute = true;
    } else if (flag === "--confirm-local-write") {
      confirmLocalWrite = true;
    } else if (flag === "--category") {
      category = argv[index + 1] ?? null;
      index += 1;
    } else if (flag === "--product-id") {
      productId = argv[index + 1] ?? null;
      index += 1;
    } else if (flag === "--market") {
      market = argv[index + 1] ?? "FR";
      index += 1;
    } else {
      throw new Error(`Option inconnue: ${flag ?? ""}.`);
    }
  }

  if (!category || !CATEGORIES.includes(category as Category)) {
    throw new Error(
      `--category requis, une valeur parmi: ${CATEGORIES.join(", ")}.`,
    );
  }
  if (!productId) throw new Error("--product-id requis.");
  if (dryRun === execute) {
    throw new Error("Choisissez exactement --dry-run ou --execute.");
  }
  if (execute && !confirmLocalWrite) {
    throw new Error("--execute exige --confirm-local-write.");
  }

  return {
    category: category as Category,
    productId,
    market: market as "FR",
    dryRun,
    execute,
  };
}

function safeCliError(error: unknown) {
  if (error instanceof AliExpressError) {
    return { ok: false, error: error.toSafeDetails() };
  }
  if (
    error instanceof AliExpressCategoryImportError ||
    error instanceof AliExpressMotorImportError ||
    error instanceof ProductIngestionError
  ) {
    return { ok: false, error: { code: error.code, message: error.message } };
  }
  return {
    ok: false,
    error: { code: "unexpected-error", message: "Import AliExpress par ID impossible." },
  };
}

async function main() {
  loadLocalEnvironment();
  const options = parseArgs(process.argv.slice(2));
  const aliexpressConfig = loadAliExpressConfig(process.env);
  const client = createAliExpressClient({ config: aliexpressConfig });
  const source = createAliExpressProductIdIngestionSource({
    client,
    productId: options.productId,
  });
  const config = loadProductIngestionDatabaseConfig(process.env);

  if (!options.dryRun && !isLocalProductIngestionDatabase(config)) {
    throw new ProductIngestionError(
      "configuration",
      "Écriture AliExpress refusée: DATABASE_URL doit cibler une base locale.",
    );
  }

  const sql = postgres(config.databaseUrl, { max: 1 });
  // The exact product id doubles as the search "query" the shared category
  // engines expect — the id-based source ignores it entirely and always
  // returns the single known product, so this value never actually drives
  // what gets fetched.
  const input = {
    query: options.productId,
    limit: 1,
    market: options.market,
    dryRun: options.dryRun,
  };

  try {
    let summary: unknown;

    switch (options.category) {
      case "frame": {
        assertLocalAliExpressFrameImportDatabase(config);
        summary = createSafeAliExpressFrameImportSummary(
          await runAliExpressFrameImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "fc-esc-stack": {
        assertLocalAliExpressFcEscStackImportDatabase(config);
        summary = createSafeAliExpressFcEscStackImportSummary(
          await runAliExpressFcEscStackImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "battery": {
        assertLocalAliExpressBatteryImportDatabase(config);
        summary = createSafeAliExpressBatteryImportSummary(
          await runAliExpressBatteryImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "fpv-camera": {
        assertLocalAliExpressFpvCameraImportDatabase(config);
        summary = createSafeAliExpressFpvCameraImportSummary(
          await runAliExpressFpvCameraImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "propeller": {
        assertLocalAliExpressPropellerImportDatabase(config);
        summary = createSafeAliExpressPropellerImportSummary(
          await runAliExpressPropellerImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "video-transmitter": {
        assertLocalAliExpressVideoTransmitterImportDatabase(config);
        summary = createSafeAliExpressVideoTransmitterImportSummary(
          await runAliExpressVideoTransmitterImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "video-antenna": {
        assertLocalAliExpressVideoAntennaImportDatabase(config);
        summary = createSafeAliExpressVideoAntennaImportSummary(
          await runAliExpressVideoAntennaImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "digital-vtx-system": {
        assertLocalAliExpressDigitalVtxSystemImportDatabase(config);
        summary = createSafeAliExpressDigitalVtxSystemImportSummary(
          await runAliExpressDigitalVtxSystemImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "radio-receiver": {
        assertLocalAliExpressRadioReceiverImportDatabase(config);
        summary = createSafeAliExpressRadioReceiverImportSummary(
          await runAliExpressRadioReceiverImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "esc": {
        assertLocalAliExpressEscImportDatabase(config);
        summary = createSafeAliExpressEscImportSummary(
          await runAliExpressEscImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "flight-controller": {
        assertLocalAliExpressFlightControllerImportDatabase(config);
        summary = createSafeAliExpressFlightControllerImportSummary(
          await runAliExpressFlightControllerImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "gps-module": {
        assertLocalAliExpressGpsModuleImportDatabase(config);
        summary = createSafeAliExpressGpsModuleImportSummary(
          await runAliExpressGpsModuleImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "buzzer": {
        assertLocalAliExpressBuzzerImportDatabase(config);
        summary = createSafeAliExpressBuzzerImportSummary(
          await runAliExpressBuzzerImport({
            source,
            lookupRepository: createPostgresAliExpressCategoryImportLookupRepository({
              config,
              sql,
            }),
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  specExtraction: createPostgresProductSpecExtractionRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
      case "motor": {
        if (!options.dryRun && !isLocalProductIngestionDatabase(config)) {
          throw new AliExpressMotorImportError(
            "configuration",
            "Écriture AliExpress refusée: DATABASE_URL doit cibler une base locale.",
          );
        }
        summary = createSafeAliExpressMotorImportSummary(
          await runAliExpressMotorImport({
            source,
            repositories: options.execute
              ? {
                  productIngestion: createPostgresProductIngestionRepository({ config, sql }),
                  classification: createPostgresProductClassificationRepository({ config, sql }),
                  structuredSpecSource:
                    createPostgresProviderProductStructuredSpecSourceRepository({ config, sql }),
                  marketOffer: createPostgresProviderMarketOfferRepository({ config, sql }),
                  variantResolution:
                    createPostgresProviderProductVariantResolutionRepository({ config, sql }),
                }
              : undefined,
            input,
          }),
        );
        break;
      }
    }

    console.info(JSON.stringify(summary, null, 2));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error(JSON.stringify(safeCliError(error), null, 2));
  process.exitCode = 1;
});
