import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import process from "node:process";
import postgres from "postgres";

try {
  process.loadEnvFile(".env.local");
} catch {
  // CI and shells may already provide DATABASE_URL.
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL est requis pour les fixtures Review.");
}

const database = new URL(databaseUrl);
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);

if (!localHosts.has(database.hostname)) {
  throw new Error(
    `Refus d'écrire les fixtures Review sur une base non locale (${database.hostname}).`,
  );
}

const builderSupportProducts = JSON.parse(
  readFileSync(
    new URL(
      "./fixtures/builder-golden-path-components.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

const confirmed = (value) => ({
  value,
  confidence: "high",
  evidence: "Fixture locale déterministe ByFPV Test Lab.",
});

const canonicalJson = (value) => {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
};

const priceAmountToCents = (amount) => {
  const [integer, fraction = ""] = amount.split(".");
  return Number(integer) * 100 + Number(fraction.padEnd(2, "0"));
};

const products = [
  {
    key: "frame",
    model: "Apex EVO 5",
    slug: "byfpv-test-lab-apex-evo-5",
    title: "ByFPV Test Lab Apex EVO 5",
    price: "39.90",
    specs: {
      wheelbase_mm: 225,
      max_prop_size_inches: 5,
      motor_mount_patterns_mm: ["16x16"],
      stack_mount_patterns_mm: ["30.5x30.5"],
      camera_widths_mm: [19],
      frame_weight_grams: 120,
      frame_format: "Freestyle",
    },
  },
  {
    key: "propeller",
    model: "5x4.3x3",
    slug: "byfpv-test-lab-5x4-3x3",
    title: "ByFPV Test Lab 5x4.3x3",
    price: "3.90",
    specs: {
      diameter_inches: 5,
      pitch_inches: 4.3,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6,
      material: "polycarbonate",
      mount_type: "standard-shaft",
      propeller_weight_grams: 4,
    },
  },
  {
    key: "motor",
    model: "2207 1950KV",
    slug: "byfpv-test-lab-2207-1950kv",
    title: "ByFPV Test Lab 2207 1950KV",
    price: "17.90",
    specs: {
      stator_width_mm: 22,
      stator_height_mm: 7,
      kv: 1950,
      mount_pattern_mm: "16x16",
      propeller_mount_type: "standard-shaft",
      shaft_diameter_mm: 5,
      motor_weight_grams: 31,
      min_battery_cells: 3,
      max_battery_cells: 6,
    },
  },
  {
    key: "battery",
    model: "6S 1300mAh",
    slug: "byfpv-test-lab-6s-1300mah",
    title: "ByFPV Test Lab 6S 1300mAh",
    price: "29.90",
    specs: {
      chemistry: "LiPo",
      cell_count: 6,
      capacity_mah: 1300,
      continuous_discharge_c: 100,
      burst_discharge_c: 150,
      connector_type: "XT60",
      battery_weight_grams: 220,
    },
  },
  {
    key: "esc",
    model: "Spark 55A 4-in-1 ESC",
    slug: "byfpv-test-lab-spark-55a-4-in-1-esc",
    title: "ByFPV Test Lab Spark 55A 4-in-1 ESC",
    price: "54.90",
    specs: {
      esc_type: "4-in-1",
      motor_output_count: 4,
      continuous_current_amps: 55,
      burst_current_amps: 65,
      min_battery_cells: 3,
      max_battery_cells: 6,
      mount_pattern_mm: "30.5x30.5",
      firmware: "AM32",
      power_connector_type: "XT60",
      esc_weight_grams: 16,
    },
  },
  {
    key: "flight-controller",
    model: "Navi F7 Flight Controller",
    slug: "byfpv-test-lab-navi-f7-flight-controller",
    title: "ByFPV Test Lab Navi F7 Flight Controller",
    price: "49.90",
    specs: {
      controller_type: "F7",
      mcu: "STM32F722",
      gyro: "ICM42688P",
      uart_count: 6,
      motor_output_count: 8,
      min_battery_cells: 3,
      max_battery_cells: 6,
      mount_pattern_mm: "30.5x30.5",
      firmware: "Betaflight",
      has_osd: true,
      blackbox_storage_mb: 16,
      has_barometer: true,
      fc_weight_grams: 8,
    },
  },
  {
    key: "fc-esc-stack",
    model: "Core F7 55A Stack",
    slug: "byfpv-test-lab-core-f7-55a-stack",
    title: "ByFPV Test Lab Core F7 55A Stack",
    price: "94.90",
    specs: null,
  },
];


const fcSpecs = {
  controller_type: "Standalone FC",
  mcu: "F7",
  gyro: "ICM42688P",
  uart_count: 5,
  motor_output_count: 4,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: false,
  fc_weight_grams: 8,
};
const escSpecs = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 55,
  burst_current_amps: 65,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "AM32",
  power_connector_type: "XT60",
  esc_weight_grams: 17,
};
products[6].specs = {
  draftSourceVersion: "fc-esc-stack-draft-v1",
  bundleType: "fc-esc-stack",
  integrationMode: "two-board-stack",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: "Stack FC + ESC fictive pour les tests locaux ByFPV.",
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  items: { flightController: fcSpecs, esc: escSpecs },
};

const compactFrameSpecs = {
  wheelbase_mm: 160,
  max_prop_size_inches: 3.5,
  motor_mount_patterns_mm: ["12x12", "16x16"],
  stack_mount_patterns_mm: ["20x20"],
  camera_widths_mm: [19],
  frame_weight_grams: 72,
  frame_format: "Compact",
};

const miniStackSpecs = {
  ...products[6].specs,
  model: "Mini F7 45A Stack",
  slug: "byfpv-test-lab-mini-f7-45a-stack",
  description: "Stack 20x20 fictive compatible avec la frame compacte.",
  mountPatternMm: "20x20",
  stackHeightMm: 12,
  totalWeightGrams: 22,
  items: {
    flightController: {
      ...fcSpecs,
      mount_pattern_mm: "20x20",
    },
    esc: {
      ...escSpecs,
      continuous_current_amps: 45,
      burst_current_amps: 55,
      mount_pattern_mm: "20x20",
      esc_weight_grams: 14,
    },
  },
};

const scenarioProducts = [
  {
    key: "category-mismatch",
    title: "[SCÉNARIO] Catégorie validée différente de la source",
    classificationCategory: "frame",
    reviewedCategory: "motor",
    sourceCategory: "frame",
    source: products[0].specs,
  },
  {
    key: "incomplete-source",
    title: "[SCÉNARIO] Source technique incomplète",
    classificationCategory: "battery",
    reviewedCategory: "battery",
    sourceCategory: "battery",
    source: {},
  },
  {
    key: "no-market-offer",
    title: "[SCÉNARIO] Produit sans offre de marché",
    classificationCategory: "motor",
    reviewedCategory: null,
    sourceCategory: null,
    source: null,
  },
  {
    key: "slug-conflict",
    title: "[SCÉNARIO] Conflit de slug public",
    classificationCategory: "propeller",
    reviewedCategory: "propeller",
    sourceCategory: "propeller",
    source: products[1].specs,
    reservedPublicSlug: "byfpv-test-scenario-slug-conflict",
    publicCatalogStatus: "withdrawn",
  },
  {
    key: "already-published",
    title: "[SCÉNARIO] Produit déjà publié",
    classificationCategory: "propeller",
    reviewedCategory: "propeller",
    sourceCategory: "propeller",
    source: products[1].specs,
    reservedPublicSlug: "byfpv-test-scenario-already-published",
    publicState: "published",
    publicCatalogStatus: "withdrawn",
  },
  {
    key: "withdrawn-publication",
    title: "[SCÉNARIO] Publication retirée",
    classificationCategory: "propeller",
    reviewedCategory: "propeller",
    sourceCategory: "propeller",
    source: products[1].specs,
    reservedPublicSlug: "byfpv-test-scenario-withdrawn-publication",
    publicState: "withdrawn",
  },
  {
    key: "incompatible-stack",
    title: "[SCÉNARIO] Stack FC et ESC incompatibles",
    classificationCategory: "fc-esc-stack",
    reviewedCategory: "fc-esc-stack",
    sourceCategory: "fc-esc-stack",
    source: {
      ...products[6].specs,
      model: "Core Incompatible Stack",
      slug: "byfpv-test-scenario-incompatible-stack",
      items: {
        flightController: {
          ...fcSpecs,
          mount_pattern_mm: "20x20",
        },
        esc: escSpecs,
      },
    },
  },
  {
    key: "stack-weight-mismatch",
    title: "[SCÉNARIO] Poids total de stack incohérent",
    classificationCategory: "fc-esc-stack",
    reviewedCategory: "fc-esc-stack",
    sourceCategory: "fc-esc-stack",
    source: {
      ...products[6].specs,
      model: "Core Weight Mismatch Stack",
      slug: "byfpv-test-scenario-stack-weight-mismatch",
      totalWeightGrams: 50,
    },
  },
  {
    key: "published-stack",
    title: "[SCÉNARIO] Ancienne stack publiée désormais retirée",
    classificationCategory: "fc-esc-stack",
    reviewedCategory: "fc-esc-stack",
    sourceCategory: "fc-esc-stack",
    source: {
      ...products[6].specs,
      model: "Legacy Core Published Stack",
      slug: "byfpv-test-scenario-published-stack",
    },
    publicBundleState: "withdrawn",
    publicBundlePrice: "94.90",
  },
  {
    key: "withdrawn-stack",
    title: "[SCÉNARIO] Stack retirée dans une configuration sauvegardée",
    classificationCategory: "fc-esc-stack",
    reviewedCategory: "fc-esc-stack",
    sourceCategory: "fc-esc-stack",
    source: {
      ...products[6].specs,
      model: "Core Withdrawn Stack",
      slug: "byfpv-test-scenario-withdrawn-stack",
    },
    publicBundleState: "withdrawn",
    publicBundlePrice: "94.90",
  },
  {
    key: "compatible-4s-battery",
    title: "ByFPV Test Lab 4S 1500mAh",
    classificationCategory: "battery",
    reviewedCategory: "battery",
    sourceCategory: "battery",
    source: {
      ...products[3].specs,
      cell_count: 4,
      capacity_mah: 1500,
      battery_weight_grams: 185,
    },
    reservedPublicSlug: "byfpv-test-lab-4s-1500mah",
    publicModel: "4S 1500mAh",
    publicState: "published",
    publicPrice: "24.90",
  },
  {
    key: "incompatible-2s-battery",
    title: "ByFPV Test Lab 2S Incompatible Battery",
    classificationCategory: "battery",
    reviewedCategory: "battery",
    sourceCategory: "battery",
    source: {
      ...products[3].specs,
      cell_count: 2,
      capacity_mah: 850,
      connector_type: "XT30",
      battery_weight_grams: 82,
    },
    reservedPublicSlug: "byfpv-test-lab-2s-incompatible-battery",
    publicModel: "2S Incompatible Battery",
    publicState: "published",
    publicPrice: "15.90",
  },
  {
    key: "compact-20x20-frame",
    title: "ByFPV Test Lab Compact 20x20 Frame",
    classificationCategory: "frame",
    reviewedCategory: "frame",
    sourceCategory: "frame",
    source: compactFrameSpecs,
    reservedPublicSlug: "byfpv-test-lab-compact-20x20-frame",
    publicModel: "Compact 20x20 Frame",
    publicState: "published",
    publicPrice: "34.90",
  },
  {
    key: "alternative-2207-motor",
    title: "ByFPV Test Lab 2207 1750KV Alternative Motor",
    classificationCategory: "motor",
    reviewedCategory: "motor",
    sourceCategory: "motor",
    source: {
      ...products[2].specs,
      kv: 1750,
      motor_weight_grams: 32,
    },
    reservedPublicSlug: "byfpv-test-lab-2207-1750kv-alternative-motor",
    publicModel: "2207 1750KV Alternative Motor",
    publicState: "published",
    publicPrice: "18.90",
  },
  {
    key: "mini-20x20-stack",
    title: "ByFPV Test Lab Mini F7 45A Stack",
    classificationCategory: "fc-esc-stack",
    reviewedCategory: "fc-esc-stack",
    sourceCategory: "fc-esc-stack",
    source: miniStackSpecs,
    publicBundleState: "published",
    publicBundlePrice: "79.90",
  },
  {
    key: "invalid-cell-range-stack",
    title: "ByFPV Test Lab Invalid Cell Range Stack",
    classificationCategory: "fc-esc-stack",
    reviewedCategory: "fc-esc-stack",
    sourceCategory: "fc-esc-stack",
    source: {
      ...products[6].specs,
      model: "Invalid Cell Range Stack",
      slug: "byfpv-test-lab-invalid-cell-range-stack",
      description: "Stack fictive non sélectionnable avec plages FC et ESC disjointes.",
      items: {
        flightController: {
          ...fcSpecs,
          min_battery_cells: 3,
          max_battery_cells: 4,
        },
        esc: {
          ...escSpecs,
          min_battery_cells: 5,
          max_battery_cells: 6,
        },
      },
    },
    publicBundleState: "published",
    publicBundlePrice: "69.90",
  },
];

const sourceVersions = {
  frame: "frame-draft-v1",
  propeller: "propeller-draft-v1",
  motor: "motor-draft-v1",
  battery: "battery-draft-v1",
  esc: "esc-draft-v1",
  "flight-controller": "flight-controller-draft-v1",
  "fc-esc-stack": "fc-esc-stack-draft-v1",
};

function extractionSpecs(category, specs) {
  switch (category) {
    case "frame":
      return {
        wheelbaseMm: confirmed(specs.wheelbase_mm),
        supportedPropSizeIn: confirmed(specs.max_prop_size_inches),
        motorMountPatternsMm: confirmed(specs.motor_mount_patterns_mm),
        stackMountPatternsMm: confirmed(specs.stack_mount_patterns_mm),
        cameraWidthsMm: confirmed(specs.camera_widths_mm),
        frameWeightGrams: confirmed(specs.frame_weight_grams),
        frameFormat: confirmed(specs.frame_format),
      };
    case "propeller":
      return {
        diameterIn: confirmed(specs.diameter_inches),
        pitchIn: confirmed(specs.pitch_inches),
        bladeCount: confirmed(specs.blade_count),
        shaftHoleMm: confirmed(specs.shaft_hole_mm),
        hubThicknessMm: confirmed(specs.hub_thickness_mm),
        material: confirmed(specs.material),
        mountType: confirmed(specs.mount_type),
        propellerWeightGrams: confirmed(specs.propeller_weight_grams),
      };
    case "motor":
      return {
        statorDiameterMm: confirmed(specs.stator_width_mm),
        statorHeightMm: confirmed(specs.stator_height_mm),
        kv: confirmed(specs.kv),
        mountPatternMm: confirmed(specs.mount_pattern_mm),
        propellerMountType: confirmed(specs.propeller_mount_type),
        shaftDiameterMm: confirmed(specs.shaft_diameter_mm),
        motorWeightGrams: confirmed(specs.motor_weight_grams),
        inputCellMin: confirmed(specs.min_battery_cells),
        inputCellMax: confirmed(specs.max_battery_cells),
      };
    case "battery":
      return {
        chemistry: confirmed("lipo"),
        chemistryText: confirmed(specs.chemistry),
        cellCount: confirmed(specs.cell_count),
        capacityMah: confirmed(specs.capacity_mah),
        continuousDischargeC: confirmed(specs.continuous_discharge_c),
        burstDischargeC: confirmed(specs.burst_discharge_c),
        connectorType: confirmed(specs.connector_type),
        batteryWeightGrams: confirmed(specs.battery_weight_grams),
      };
    case "esc":
      return {
        escType: confirmed(specs.esc_type),
        motorOutputCount: confirmed(specs.motor_output_count),
        continuousCurrentA: confirmed(specs.continuous_current_amps),
        burstCurrentA: confirmed(specs.burst_current_amps),
        inputCellMin: confirmed(specs.min_battery_cells),
        inputCellMax: confirmed(specs.max_battery_cells),
        mountPatternMm: confirmed(specs.mount_pattern_mm),
        firmware: confirmed(specs.firmware),
        powerConnectorType: confirmed(specs.power_connector_type),
        escWeightGrams: confirmed(specs.esc_weight_grams),
      };
    case "flight-controller":
      return {
        controllerType: confirmed(specs.controller_type),
        mcuText: confirmed(specs.mcu),
        gyroText: confirmed(specs.gyro),
        uartCount: confirmed(specs.uart_count),
        motorOutputCount: confirmed(specs.motor_output_count),
        inputCellMin: confirmed(specs.min_battery_cells),
        inputCellMax: confirmed(specs.max_battery_cells),
        mountPatternMmText: confirmed(specs.mount_pattern_mm),
        firmware: confirmed(specs.firmware),
        hasOsd: confirmed(specs.has_osd),
        blackboxStorageMb: confirmed(specs.blackbox_storage_mb),
        hasBarometer: confirmed(specs.has_barometer),
        fcWeightGrams: confirmed(specs.fc_weight_grams),
      };
    case "fc-esc-stack":
      return specs;
  }
}

const uuid = (prefix, index) =>
  `${prefix}000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
const now = new Date("2026-07-26T12:00:00.000Z");
const runId = uuid("10", 1);
const sql = postgres(databaseUrl, { max: 1 });
const expectedNominalProducts = Object.freeze(
  products.map((product, index) =>
    Object.freeze({
      id: uuid("20", index + 1),
      externalProductId: `byfpv-test-lab-${product.key}-v1`,
      category: product.key,
      sourceVersion: sourceVersions[product.key],
      price: product.price,
      priceCents: priceAmountToCents(product.price),
      model: product.model,
      slug: product.slug,
      specs: product.specs,
    })
  ),
);
const historicalSavedConfiguration = JSON.parse(
  readFileSync(
    new URL(
      "./fixtures/review-withdrawn-stack-saved-configuration.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

export async function seedReviewFixtures() {
  await sql.begin(async (transaction) => {
    await transaction`
      insert into private.provider_ingestion_runs (
        id, provider, source_query, requested_limit, status, started_at,
        finished_at, fetched_count, stored_count, error_count
      ) values (
        ${runId}, 'aliexpress', 'byfpv-review-fixtures',
        ${products.length + scenarioProducts.length + builderSupportProducts.length}, 'succeeded',
        ${now}, ${now}, ${products.length + scenarioProducts.length + builderSupportProducts.length},
        ${products.length + scenarioProducts.length + builderSupportProducts.length}, 0
      )
      on conflict (id) do nothing
    `;

    for (const [index, product] of products.entries()) {
      const position = index + 1;
      const snapshotId = uuid("11", position);
      const productId = uuid("20", position);
      const extractionId = uuid("30", position);
      const sourceId = uuid("40", position);
      const eventId = uuid("50", position);
      const offerId = uuid("60", position);
      const externalProductId = `byfpv-test-lab-${product.key}-v1`;
      const rawPayload = {
        fixture: true,
        brand: "ByFPV Test Lab",
        category: product.key,
        title: product.title,
      };
      const payloadHash = createHash("sha256")
        .update(JSON.stringify(rawPayload))
        .digest("hex");
      const offerHash = createHash("sha256")
        .update(`${externalProductId}:FR:${product.price}`)
        .digest("hex");

      await transaction`
        insert into private.provider_product_snapshots (
          id, ingestion_run_id, provider, external_product_id, raw_payload,
          payload_hash, fetched_at
        ) values (
          ${snapshotId}, ${runId}, 'aliexpress', ${externalProductId},
          ${transaction.json(rawPayload)}, ${payloadHash}, ${now}
        )
        on conflict (id) do update
        set
          raw_payload = excluded.raw_payload,
          payload_hash = excluded.payload_hash,
          fetched_at = excluded.fetched_at
      `;
      await transaction`
        insert into private.provider_products (
          id, provider, external_product_id, title, product_url, price_amount,
          price_currency, review_status, reviewed_category,
          first_seen_at, last_seen_at,
          last_ingestion_run_id, last_snapshot_id, created_at, updated_at,
          classification_category, classification_confidence,
          classification_score, classification_reasons, classified_at,
          classification_version
        ) values (
          ${productId}, 'aliexpress', ${externalProductId}, ${product.title},
          ${`https://byfpv-test.invalid/${product.key}`}, ${product.price},
          'EUR', 'approved', ${product.key}, ${now}, ${now}, ${runId}, ${snapshotId}, ${now},
          ${now}, ${product.key}, 'high', 99, ${transaction.json([])}, ${now},
          'rules-v2'
        )
        on conflict (provider, external_product_id) do update
        set
          title = excluded.title,
          product_url = excluded.product_url,
          price_amount = excluded.price_amount,
          price_currency = excluded.price_currency,
          review_status = excluded.review_status,
          reviewed_category = excluded.reviewed_category,
          last_seen_at = excluded.last_seen_at,
          last_ingestion_run_id = excluded.last_ingestion_run_id,
          last_snapshot_id = excluded.last_snapshot_id,
          updated_at = excluded.updated_at,
          classification_category = excluded.classification_category,
          classification_confidence = excluded.classification_confidence,
          classification_score = excluded.classification_score,
          classification_reasons = excluded.classification_reasons,
          classified_at = excluded.classified_at,
          classification_version = excluded.classification_version
        where private.provider_products.id = ${productId}
      `;
      await transaction`
        insert into private.provider_product_spec_extractions (
          id, provider_product_id, category, extractor_version,
          extraction_origin, specs, extracted_at, created_at, updated_at
        ) values (
          ${extractionId}, ${productId}, ${product.key}, 'spec-rules-v3',
          'structured-source',
          ${transaction.json(extractionSpecs(product.key, product.specs))},
          ${now}, ${now}, ${now}
        )
        on conflict (id) do update
        set
          category = excluded.category,
          extractor_version = excluded.extractor_version,
          extraction_origin = excluded.extraction_origin,
          specs = excluded.specs,
          extracted_at = excluded.extracted_at,
          updated_at = excluded.updated_at
      `;
      await transaction`
        insert into private.provider_product_structured_spec_sources (
          id, provider_product_id, category, source_version, revision,
          current_extraction_id, specs, created_by, created_at, updated_at
        ) values (
          ${sourceId}, ${productId}, ${product.key},
          ${sourceVersions[product.key]}, 1, ${extractionId},
          ${transaction.json(product.specs)}, 'review-fixture', ${now}, ${now}
        )
        on conflict (provider_product_id, category) do update
        set
          source_version = excluded.source_version,
          current_extraction_id = excluded.current_extraction_id,
          specs = excluded.specs,
          updated_at = excluded.updated_at
      `;
      await transaction`
        insert into private.provider_product_structured_spec_source_events (
          id, provider_product_id, structured_spec_source_id, extraction_id,
          category, source_version, revision, specs, created_by, created_at
        ) values (
          ${eventId}, ${productId}, ${sourceId}, ${extractionId},
          ${product.key}, ${sourceVersions[product.key]}, 1,
          ${transaction.json(product.specs)}, 'review-fixture', ${now}
        )
        on conflict (id) do update
        set
          extraction_id = excluded.extraction_id,
          source_version = excluded.source_version,
          specs = excluded.specs
      `;
      await transaction`
        insert into private.provider_product_market_offers (
          id, provider_product_id, country_code, availability_status,
          price_amount, price_currency, product_url, affiliate_url, content_hash,
          current_observed_at, first_seen_at, last_seen_at, created_at,
          updated_at
        ) values (
          ${offerId}, ${productId}, 'FR', 'available', ${product.price}, 'EUR',
          ${`https://byfpv-test.invalid/${product.key}`},
          ${`https://byfpv-test.invalid/affiliate/${product.key}`},
          ${offerHash}, ${now},
          ${now}, ${now}, ${now}, ${now}
        )
        on conflict (provider_product_id, country_code) do update
        set
          availability_status = excluded.availability_status,
          price_amount = excluded.price_amount,
          price_currency = excluded.price_currency,
          product_url = excluded.product_url,
          affiliate_url = excluded.affiliate_url,
          content_hash = excluded.content_hash,
          current_observed_at = excluded.current_observed_at,
          last_seen_at = excluded.last_seen_at,
          updated_at = excluded.updated_at
      `;

      if (product.key === "fc-esc-stack") {
        await transaction`
          update public.component_bundles bundle
          set
            model = ${product.model},
            slug = ${product.slug},
            mount_pattern_mm = ${product.specs.mountPatternMm},
            fc_esc_connection = ${product.specs.fcEscConnection},
            stack_height_mm = ${product.specs.stackHeightMm},
            total_weight_grams = ${product.specs.totalWeightGrams},
            updated_at = ${now}
          from private.provider_product_publications publication
          where publication.provider_product_id = ${productId}
            and publication.public_bundle_id = bundle.id
        `;
        await transaction`
          update public.component_bundle_items item
          set specifications = ${transaction.json(product.specs.items.flightController)},
              updated_at = ${now}
          from private.provider_product_publications publication
          where publication.provider_product_id = ${productId}
            and publication.public_bundle_id = item.bundle_id
            and item.role = 'flight-controller'
        `;
        await transaction`
          update public.component_bundle_items item
          set specifications = ${transaction.json(product.specs.items.esc)},
              updated_at = ${now}
          from private.provider_product_publications publication
          where publication.provider_product_id = ${productId}
            and publication.public_bundle_id = item.bundle_id
            and item.role = 'esc'
        `;
        await transaction`
          update public.component_bundle_market_offers offer
          set
            affiliate_url =
              ${`https://byfpv-test.invalid/affiliate/${product.key}`},
            updated_at = ${now}
          from private.provider_product_publications publication
          where publication.provider_product_id = ${productId}
            and publication.public_bundle_id = offer.public_bundle_id
            and offer.country_code = 'FR'
        `;
      } else {
        await transaction`
          update public.components component
          set
            model = ${product.model},
            slug = ${product.slug},
            price_cents = ${priceAmountToCents(product.price)},
            specifications = ${transaction.json(product.specs)},
            updated_at = ${now}
          from private.provider_product_publications publication
          where publication.provider_product_id = ${productId}
            and publication.public_component_id = component.id
        `;
      }
    }

    for (const [index, product] of builderSupportProducts.entries()) {
      const position = index + 1;
      const snapshotId = uuid("82", position);
      const offerId = uuid("83", position);
      const externalProductId = `byfpv-test-builder-${product.key}-v1`;
      const rawPayload = {
        fixture: true,
        goldenPath: true,
        brand: "ByFPV Test Lab",
        category: product.key,
        title: product.title,
      };
      const payloadHash = createHash("sha256")
        .update(JSON.stringify(rawPayload))
        .digest("hex");
      const offerHash = createHash("sha256")
        .update(`${externalProductId}:FR:${product.price}`)
        .digest("hex");

      await transaction`
        insert into private.provider_product_snapshots (
          id, ingestion_run_id, provider, external_product_id, raw_payload,
          payload_hash, fetched_at
        ) values (
          ${snapshotId}, ${runId}, 'aliexpress', ${externalProductId},
          ${transaction.json(rawPayload)}, ${payloadHash}, ${now}
        )
        on conflict (id) do update
        set
          raw_payload = excluded.raw_payload,
          payload_hash = excluded.payload_hash,
          fetched_at = excluded.fetched_at
      `;
      await transaction`
        insert into private.provider_products (
          id, provider, external_product_id, title, product_url, price_amount,
          price_currency, review_status, reviewed_category,
          first_seen_at, last_seen_at, last_ingestion_run_id, last_snapshot_id,
          created_at, updated_at, classification_category,
          classification_confidence, classification_score,
          classification_reasons, classified_at, classification_version
        ) values (
          ${product.providerProductId}, 'aliexpress', ${externalProductId},
          ${product.title},
          ${`https://byfpv-test.invalid/builder/${product.key}`},
          ${product.price}, 'EUR', 'approved', ${product.key},
          ${now}, ${now}, ${runId}, ${snapshotId}, ${now}, ${now},
          ${product.key}, 'high', 99, ${transaction.json([])}, ${now},
          'fixture-golden-path-v1'
        )
        on conflict (provider, external_product_id) do update
        set
          title = excluded.title,
          product_url = excluded.product_url,
          price_amount = excluded.price_amount,
          price_currency = excluded.price_currency,
          review_status = excluded.review_status,
          reviewed_category = excluded.reviewed_category,
          last_seen_at = excluded.last_seen_at,
          last_ingestion_run_id = excluded.last_ingestion_run_id,
          last_snapshot_id = excluded.last_snapshot_id,
          updated_at = excluded.updated_at,
          classification_category = excluded.classification_category,
          classification_confidence = excluded.classification_confidence,
          classification_score = excluded.classification_score,
          classification_reasons = excluded.classification_reasons,
          classified_at = excluded.classified_at,
          classification_version = excluded.classification_version
      `;
      await transaction`
        insert into private.provider_product_market_offers (
          id, provider_product_id, country_code, availability_status,
          price_amount, price_currency, product_url, affiliate_url, content_hash,
          current_observed_at, first_seen_at, last_seen_at, created_at,
          updated_at
        ) values (
          ${offerId}, ${product.providerProductId}, 'FR', 'available',
          ${product.price}, 'EUR',
          ${`https://byfpv-test.invalid/builder/${product.key}`},
          ${`https://byfpv-test.invalid/affiliate/builder/${product.key}`},
          ${offerHash}, ${now}, ${now}, ${now}, ${now}, ${now}
        )
        on conflict (provider_product_id, country_code) do update
        set
          availability_status = excluded.availability_status,
          price_amount = excluded.price_amount,
          price_currency = excluded.price_currency,
          product_url = excluded.product_url,
          affiliate_url = excluded.affiliate_url,
          content_hash = excluded.content_hash,
          current_observed_at = excluded.current_observed_at,
          last_seen_at = excluded.last_seen_at,
          updated_at = excluded.updated_at
      `;
    }

    for (const [index, scenario] of scenarioProducts.entries()) {
      const position = index + 1;
      const snapshotId = uuid("71", position);
      const productId = uuid("72", position);
      const extractionId = uuid("73", position);
      const sourceId = uuid("74", position);
      const eventId = uuid("75", position);
      const publicComponentId = uuid("76", position);
      const publicationId = uuid("77", position);
      const publicBundleId = uuid("78", position);
      const offerId = uuid("79", position);
      const externalProductId = `byfpv-test-scenario-${scenario.key}-v1`;
      const rawPayload = {
        fixture: true,
        scenario: scenario.key,
        title: scenario.title,
      };
      const payloadHash = createHash("sha256")
        .update(JSON.stringify(rawPayload))
        .digest("hex");

      await transaction`
        insert into private.provider_product_snapshots (
          id, ingestion_run_id, provider, external_product_id, raw_payload,
          payload_hash, fetched_at
        ) values (
          ${snapshotId}, ${runId}, 'aliexpress', ${externalProductId},
          ${transaction.json(rawPayload)}, ${payloadHash}, ${now}
        )
        on conflict (id) do nothing
      `;
      await transaction`
        insert into private.provider_products (
          id, provider, external_product_id, title, product_url, review_status,
          reviewed_category, first_seen_at, last_seen_at,
          last_ingestion_run_id, last_snapshot_id, created_at, updated_at,
          classification_category, classification_confidence,
          classification_score, classification_reasons, classified_at,
          classification_version
        ) values (
          ${productId}, 'aliexpress', ${externalProductId}, ${scenario.title},
          ${`https://byfpv-test.invalid/scenario/${scenario.key}`},
          ${scenario.reviewedCategory ? "approved" : "pending"},
          ${scenario.reviewedCategory}, ${now}, ${now}, ${runId},
          ${snapshotId}, ${now}, ${now}, ${scenario.classificationCategory},
          'high', 99, ${transaction.json([])}, ${now}, 'rules-v2'
        )
        on conflict (provider, external_product_id) do nothing
      `;

      if (scenario.source) {
        const sourceVersion = sourceVersions[scenario.sourceCategory];
        const scenarioExtraction =
          scenario.key === "incomplete-source"
            ? {}
            : extractionSpecs(scenario.sourceCategory, scenario.source);
        await transaction`
          insert into private.provider_product_spec_extractions (
            id, provider_product_id, category, extractor_version,
            extraction_origin, specs, extracted_at, created_at, updated_at
          ) values (
            ${extractionId}, ${productId}, ${scenario.sourceCategory},
            'spec-rules-v3', 'structured-source',
            ${transaction.json(scenarioExtraction)},
            ${now}, ${now}, ${now}
          )
          on conflict (id) do update
          set
            category = excluded.category,
            extractor_version = excluded.extractor_version,
            extraction_origin = excluded.extraction_origin,
            specs = excluded.specs,
            extracted_at = excluded.extracted_at,
            updated_at = excluded.updated_at
        `;
        await transaction`
          insert into private.provider_product_structured_spec_sources (
            id, provider_product_id, category, source_version, revision,
            current_extraction_id, specs, created_by, created_at, updated_at
          ) values (
            ${sourceId}, ${productId}, ${scenario.sourceCategory},
            ${sourceVersion}, 1, ${extractionId},
            ${transaction.json(scenario.source)}, 'review-fixture',
            ${now}, ${now}
          )
          on conflict (provider_product_id, category) do update
          set
            source_version = excluded.source_version,
            current_extraction_id = excluded.current_extraction_id,
            specs = excluded.specs,
            updated_at = excluded.updated_at
        `;
        await transaction`
          insert into private.provider_product_structured_spec_source_events (
            id, provider_product_id, structured_spec_source_id, extraction_id,
            category, source_version, revision, specs, created_by, created_at
          ) values (
            ${eventId}, ${productId}, ${sourceId}, ${extractionId},
            ${scenario.sourceCategory}, ${sourceVersion}, 1,
            ${transaction.json(scenario.source)}, 'review-fixture', ${now}
          )
          on conflict (id) do update
          set
            extraction_id = excluded.extraction_id,
            source_version = excluded.source_version,
            specs = excluded.specs
        `;
      }

      if (scenario.publicPrice) {
        const contentHash = createHash("sha256")
          .update(`${externalProductId}:FR:${scenario.publicPrice}`)
          .digest("hex");
        await transaction`
          insert into private.provider_product_market_offers (
            id, provider_product_id, country_code, availability_status,
            price_amount, price_currency, product_url, affiliate_url, content_hash,
            current_observed_at, first_seen_at, last_seen_at, created_at,
            updated_at
          ) values (
            ${offerId}, ${productId}, 'FR', 'available',
            ${scenario.publicPrice}, 'EUR',
            ${`https://byfpv-review-fixtures.invalid/${scenario.key}`},
            ${`https://byfpv-review-fixtures.invalid/affiliate/${scenario.key}`},
            ${contentHash}, ${now}, ${now}, ${now}, ${now}, ${now}
          )
          on conflict (provider_product_id, country_code) do update
          set
            availability_status = excluded.availability_status,
            price_amount = excluded.price_amount,
            price_currency = excluded.price_currency,
            product_url = excluded.product_url,
            affiliate_url = excluded.affiliate_url,
            content_hash = excluded.content_hash,
            current_observed_at = excluded.current_observed_at,
            last_seen_at = excluded.last_seen_at,
            updated_at = excluded.updated_at
        `;
      }

      if (scenario.reservedPublicSlug) {
        const publicCatalogStatus =
          scenario.publicCatalogStatus ??
          (scenario.publicState === "withdrawn" ? "withdrawn" : "active");
        await transaction`
          insert into public.components (
            id, category_id, brand, model, slug, description, image_url,
            specifications, catalog_status, withdrawn_at, is_fixture,
            created_at, updated_at
          )
          select
            ${publicComponentId}, category.id, 'ByFPV Test Lab',
            ${scenario.publicModel ?? scenario.title}, ${scenario.reservedPublicSlug},
            'Composant public réservé à un scénario local.', null,
            ${transaction.json(scenario.source)},
            ${publicCatalogStatus},
            ${publicCatalogStatus === "withdrawn" ? now : null},
            true, ${now}, ${now}
          from public.component_categories category
          where category.slug = ${scenario.sourceCategory}
          on conflict (id) do update
          set
            category_id = excluded.category_id,
            model = excluded.model,
            slug = excluded.slug,
            specifications = excluded.specifications,
            catalog_status = excluded.catalog_status,
            withdrawn_at = excluded.withdrawn_at,
            is_fixture = excluded.is_fixture,
            updated_at = excluded.updated_at
        `;
      }

      if (scenario.publicState) {
        await transaction`
          insert into private.provider_product_publications (
            id, provider_product_id, public_component_id, publication_status,
            structured_spec_source_event_id, created_at, updated_at,
            published_at, withdrawn_at
          ) values (
            ${publicationId}, ${productId}, ${publicComponentId},
            ${scenario.publicState}, ${eventId}, ${now}, ${now}, ${now},
            ${scenario.publicState === "withdrawn" ? now : null}
          )
          on conflict (provider_product_id) do update
          set structured_spec_source_event_id =
            excluded.structured_spec_source_event_id
        `;
      }

      if (scenario.publicBundleState) {
        const bundleWithdrawn =
          scenario.publicBundleState === "withdrawn";
        await transaction`
          insert into public.component_bundles (
            id, bundle_type, integration_mode, brand, model, slug,
            description, image_url, mount_pattern_mm, fc_esc_connection,
            stack_height_mm, total_weight_grams, catalog_status, withdrawn_at,
            is_fixture, created_at, updated_at
          ) values (
            ${publicBundleId}, 'fc-esc-stack',
            ${scenario.source.integrationMode}, 'ByFPV Test Lab',
            ${scenario.source.model}, ${scenario.source.slug},
            ${scenario.source.description}, null,
            ${scenario.source.mountPatternMm},
            ${scenario.source.fcEscConnection},
            ${scenario.source.stackHeightMm},
            ${scenario.source.totalWeightGrams},
            ${bundleWithdrawn ? "withdrawn" : "active"},
            ${bundleWithdrawn ? now : null}, true, ${now}, ${now}
          )
          on conflict (id) do update
          set
            integration_mode = excluded.integration_mode,
            model = excluded.model,
            slug = excluded.slug,
            description = excluded.description,
            mount_pattern_mm = excluded.mount_pattern_mm,
            fc_esc_connection = excluded.fc_esc_connection,
            stack_height_mm = excluded.stack_height_mm,
            total_weight_grams = excluded.total_weight_grams,
            catalog_status = excluded.catalog_status,
            withdrawn_at = excluded.withdrawn_at,
            is_fixture = excluded.is_fixture,
            updated_at = excluded.updated_at
        `;
        await transaction`
          insert into public.component_bundle_items (
            bundle_id, role, specifications, created_at, updated_at
          ) values (
            ${publicBundleId}, 'flight-controller',
            ${transaction.json(scenario.source.items.flightController)},
            ${now}, ${now}
          )
          on conflict (bundle_id, role) do update
          set specifications = excluded.specifications,
              updated_at = excluded.updated_at
        `;
        await transaction`
          insert into public.component_bundle_items (
            bundle_id, role, specifications, created_at, updated_at
          ) values (
            ${publicBundleId}, 'esc',
            ${transaction.json(scenario.source.items.esc)}, ${now}, ${now}
          )
          on conflict (bundle_id, role) do update
          set specifications = excluded.specifications,
              updated_at = excluded.updated_at
        `;
        await transaction`
          insert into public.component_bundle_market_offers (
            public_bundle_id, provider, external_product_id, country_code,
            availability_status, price_amount, price_currency, product_url,
            affiliate_url, current_observed_at, published_at, created_at,
            updated_at
          ) values (
            ${publicBundleId}, 'fixture', ${externalProductId}, 'FR',
            'available', ${scenario.publicBundlePrice}, 'EUR',
            ${`https://byfpv-review-fixtures.invalid/${scenario.key}`},
            ${`https://byfpv-review-fixtures.invalid/affiliate/${scenario.key}`},
            ${now}, ${now}, ${now}, ${now}
          )
          on conflict (public_bundle_id, country_code) do update
          set
            availability_status = excluded.availability_status,
            price_amount = excluded.price_amount,
            price_currency = excluded.price_currency,
            product_url = excluded.product_url,
            affiliate_url = excluded.affiliate_url,
            current_observed_at = excluded.current_observed_at,
            updated_at = excluded.updated_at
        `;
        await transaction`
          insert into private.provider_product_publications (
            id, provider_product_id, public_bundle_id, publication_status,
            structured_spec_source_event_id, created_at, updated_at,
            published_at, withdrawn_at
          ) values (
            ${publicationId}, ${productId}, ${publicBundleId},
            ${scenario.publicBundleState}, ${eventId}, ${now}, ${now}, ${now},
            ${bundleWithdrawn ? now : null}
          )
          on conflict (provider_product_id) do update
          set
            public_component_id = null,
            public_bundle_id = excluded.public_bundle_id,
            publication_status = excluded.publication_status,
            structured_spec_source_event_id =
              excluded.structured_spec_source_event_id,
            updated_at = excluded.updated_at,
            published_at = excluded.published_at,
            withdrawn_at = excluded.withdrawn_at
        `;
      }
    }
  });
}

export async function verifyPrivateReviewFixtures() {
  const classificationPairConstraints = await sql`
    select 1
    from pg_constraint
    where conname =
      'provider_products_classification_category_confidence_pair_check'
      and conrelid = 'private.provider_products'::regclass
      and convalidated
  `;

  if (classificationPairConstraints.length !== 1) {
    throw new Error(
      "La contrainte interdisant une classification partielle est absente.",
    );
  }

  const nominal = await sql`
    select
      product.id,
      product.external_product_id,
      product.classification_category,
      product.classification_confidence,
      product.reviewed_category,
      product.review_status,
      source.category as source_category,
      source.source_version,
      source.revision,
      source.current_extraction_id,
      extraction.category as extraction_category,
      event.id as event_id,
      event.category as event_category,
      offer.id as offer_id,
      offer.country_code as offer_country_code,
      offer.price_amount as offer_price_amount,
      offer.price_currency as offer_price_currency
    from private.provider_products product
    left join private.provider_product_structured_spec_sources source
      on source.provider_product_id = product.id
    left join private.provider_product_structured_spec_source_events event
      on event.structured_spec_source_id = source.id
      and event.revision = source.revision
    left join private.provider_product_spec_extractions extraction
      on extraction.id = source.current_extraction_id
    left join private.provider_product_market_offers offer
      on offer.provider_product_id = product.id
      and offer.country_code = 'FR'
    where product.external_product_id like 'byfpv-test-lab-%'
    order by product.external_product_id
  `;

  const expectedById = new Map(
    expectedNominalProducts.map((product) => [product.id, product]),
  );
  const valid =
    nominal.length === expectedNominalProducts.length &&
    nominal.every((row) => {
      const expected = expectedById.get(row.id);

      return (
        expected !== undefined &&
        row.external_product_id === expected.externalProductId &&
        row.classification_category === expected.category &&
        row.classification_confidence === "high" &&
        row.reviewed_category === expected.category &&
        row.review_status === "approved" &&
        row.source_category === expected.category &&
        row.source_version === expected.sourceVersion &&
        row.revision === 1 &&
        row.current_extraction_id &&
        row.extraction_category === expected.category &&
        row.event_id &&
        row.event_category === expected.category &&
        row.offer_id &&
        row.offer_country_code === "FR" &&
        row.offer_price_amount === expected.price &&
        row.offer_price_currency === "EUR"
      );
    });

  if (!valid) {
    throw new Error(
      "Fixtures Review nominales incohérentes : classification, review, source structurée, extraction et événement doivent partager exactement la même catégorie.",
    );
  }

  const builderSupportFixtures = await sql`
    select
      product.id,
      product.external_product_id,
      product.classification_category,
      product.classification_confidence,
      product.reviewed_category,
      product.review_status,
      offer.country_code,
      offer.availability_status,
      offer.price_amount,
      offer.price_currency
    from private.provider_products product
    join private.provider_product_market_offers offer
      on offer.provider_product_id = product.id
     and offer.country_code = 'FR'
    where product.external_product_id like 'byfpv-test-builder-%'
    order by product.external_product_id
  `;
  const expectedBuilderSupportById = new Map(
    builderSupportProducts.map((product) => [product.providerProductId, product]),
  );
  if (
    builderSupportFixtures.length !== builderSupportProducts.length ||
    builderSupportFixtures.some((row) => {
      const expected = expectedBuilderSupportById.get(row.id);
      return (
        !expected ||
        row.external_product_id !==
          `byfpv-test-builder-${expected.key}-v1` ||
        row.classification_category !== expected.key ||
        row.classification_confidence !== "high" ||
        row.reviewed_category !== expected.key ||
        row.review_status !== "approved" ||
        row.country_code !== "FR" ||
        row.availability_status !== "available" ||
        row.price_amount !== expected.price ||
        row.price_currency !== "EUR"
      );
    })
  ) {
    throw new Error(
      "Les six fixtures privées du golden path Builder sont incomplètes.",
    );
  }

  const scenarios = await sql`
    select
      product.external_product_id,
      product.review_status,
      product.reviewed_category,
      source.category as source_category,
      offer.id as offer_id
    from private.provider_products product
    left join private.provider_product_structured_spec_sources source
      on source.provider_product_id = product.id
    left join private.provider_product_market_offers offer
      on offer.provider_product_id = product.id
    where product.external_product_id like 'byfpv-test-scenario-%'
    order by product.external_product_id
  `;

  const expectedScenarios = new Map(
    scenarioProducts.map((scenario) => [
      `byfpv-test-scenario-${scenario.key}-v1`,
      scenario,
    ]),
  );
  if (
    scenarios.length !== scenarioProducts.length ||
    scenarios.some((row) => {
      const expected = expectedScenarios.get(row.external_product_id);
      return (
        !expected ||
        row.reviewed_category !== expected.reviewedCategory ||
        row.source_category !== expected.sourceCategory ||
        Boolean(row.offer_id) !== Boolean(expected.publicPrice)
      );
    })
  ) {
    throw new Error(
      `Fixtures de scénarios incomplètes : ${scenarios.length}/${scenarioProducts.length}.`,
    );
  }

  const publicScenarios = await sql`
    select
      component.slug,
      component.catalog_status,
      publication.publication_status,
      publication.structured_spec_source_event_id
    from public.components component
    left join private.provider_product_publications publication
      on publication.public_component_id = component.id
    where component.slug like 'byfpv-test-scenario-%'
       or component.slug in (
         'byfpv-test-lab-4s-1500mah',
         'byfpv-test-lab-2s-incompatible-battery',
         'byfpv-test-lab-compact-20x20-frame',
         'byfpv-test-lab-2207-1750kv-alternative-motor'
       )
    order by component.slug
  `;

  const expectedPublicScenarios = scenarioProducts.filter(
    (scenario) => scenario.reservedPublicSlug,
  );
  const expectedPublicScenariosBySlug = new Map(
    expectedPublicScenarios.map((scenario) => [
      scenario.reservedPublicSlug,
      scenario,
    ]),
  );
  if (
    publicScenarios.length !== expectedPublicScenarios.length ||
    publicScenarios.some((row) => {
      const expected = expectedPublicScenariosBySlug.get(row.slug);
      const expectedCatalogStatus =
        expected?.publicCatalogStatus ??
        (expected?.publicState === "withdrawn" ? "withdrawn" : "active");
      return !expected || row.catalog_status !== expectedCatalogStatus;
    }) ||
    publicScenarios.filter(
      (row) => row.publication_status === "published",
    ).length !==
      expectedPublicScenarios.filter(
        (scenario) => scenario.publicState === "published",
      ).length ||
    publicScenarios.filter(
      (row) =>
        row.publication_status === "withdrawn" &&
        row.catalog_status === "withdrawn",
    ).length !== 1 ||
    publicScenarios.filter((row) => row.publication_status !== null).some(
      (row) => !row.structured_spec_source_event_id,
    )
  ) {
    throw new Error("Les scénarios publics ne sont pas dans l’état attendu.");
  }

  const publicBundleScenarios = await sql`
    select
      bundle.slug,
      bundle.catalog_status,
      count(item.role)::integer as member_count,
      publication.publication_status,
      publication.structured_spec_source_event_id,
      offer.country_code,
      offer.price_amount,
      offer.price_currency
    from public.component_bundles bundle
    join public.component_bundle_items item on item.bundle_id = bundle.id
    left join private.provider_product_publications publication
      on publication.public_bundle_id = bundle.id
    left join public.component_bundle_market_offers offer
      on offer.public_bundle_id = bundle.id
     and offer.country_code = 'FR'
    where bundle.slug like 'byfpv-test-scenario-%'
       or bundle.slug in (
         'byfpv-test-lab-mini-f7-45a-stack',
         'byfpv-test-lab-invalid-cell-range-stack'
       )
    group by
      bundle.slug,
      bundle.catalog_status,
      publication.publication_status,
      publication.structured_spec_source_event_id,
      offer.country_code,
      offer.price_amount,
      offer.price_currency
  `;

  const expectedBundleScenarios = new Map(
    scenarioProducts
      .filter((scenario) => scenario.publicBundleState)
      .map((scenario) => [scenario.source.slug, scenario]),
  );
  if (
    publicBundleScenarios.length !== expectedBundleScenarios.size ||
    publicBundleScenarios.some(
      (row) => {
        const expected = expectedBundleScenarios.get(row.slug);
        return (
        !expected ||
        row.member_count !== 2 ||
        !row.structured_spec_source_event_id ||
        row.country_code !== "FR" ||
        row.price_amount !== expected.publicBundlePrice ||
        row.price_currency !== "EUR" ||
        row.catalog_status !==
          (expected.publicBundleState === "withdrawn"
            ? "withdrawn"
            : "active") ||
        row.publication_status !== expected.publicBundleState
        );
      },
    ) ||
    publicBundleScenarios.filter(
      (row) =>
        row.catalog_status === "active" &&
        row.publication_status === "published",
    ).length !==
      scenarioProducts.filter(
        (scenario) => scenario.publicBundleState === "published",
      ).length ||
    publicBundleScenarios.filter(
      (row) =>
        row.catalog_status === "withdrawn" &&
        row.publication_status === "withdrawn",
    ).length !==
      scenarioProducts.filter(
        (scenario) => scenario.publicBundleState === "withdrawn",
      ).length
  ) {
    throw new Error("La stack publique de scénario est incomplète.");
  }

  const historicalSelection =
    historicalSavedConfiguration.builds?.[0]?.selection;
  const historicalEscId = historicalSelection?.escId;
  const historicalFlightControllerId =
    historicalSelection?.flightControllerId;
  const historicalBundleId =
    typeof historicalEscId === "string"
      ? /^bundle:([^:]+):esc$/.exec(historicalEscId)?.[1]
      : null;

  if (
    !historicalBundleId ||
    historicalFlightControllerId !==
      `bundle:${historicalBundleId}:flight-controller`
  ) {
    throw new Error(
      "La configuration sauvegardée historique de stack est invalide.",
    );
  }

  const historicalBundle = await sql`
    select
      bundle.catalog_status,
      array_agg(item.role order by item.role) as roles
    from public.component_bundles bundle
    join public.component_bundle_items item on item.bundle_id = bundle.id
    where bundle.id = ${historicalBundleId}
    group by bundle.catalog_status
  `;

  if (
    historicalBundle.length !== 1 ||
    historicalBundle[0].catalog_status !== "withdrawn" ||
    JSON.stringify(historicalBundle[0].roles) !==
      JSON.stringify(["esc", "flight-controller"])
  ) {
    throw new Error(
      "La stack retirée de la configuration historique n’est plus résoluble.",
    );
  }

  const [counts] = await sql`
    with fixture_products as (
      select id
      from private.provider_products
      where external_product_id like 'byfpv-test-lab-%'
         or external_product_id like 'byfpv-test-scenario-%'
    )
    select
      (select count(*)::integer from fixture_products) as products,
      (
        select count(distinct product.classification_category)::integer
        from private.provider_products product
        join fixture_products fixture on fixture.id = product.id
      ) as categories,
      (
        select count(*)::integer
        from private.provider_product_structured_spec_sources source
        join fixture_products fixture on fixture.id = source.provider_product_id
      ) as sources,
      (
        select count(*)::integer
        from private.provider_product_structured_spec_source_events event
        join fixture_products fixture on fixture.id = event.provider_product_id
      ) as source_events,
      (
        select count(*)::integer
        from private.provider_product_spec_extractions extraction
        join fixture_products fixture
          on fixture.id = extraction.provider_product_id
      ) as extractions,
      (
        select count(*)::integer
        from private.provider_product_publications publication
        join fixture_products fixture
          on fixture.id = publication.provider_product_id
      ) as publications,
      (select count(*)::integer from public.components component
        where component.slug like 'byfpv-test-%') as public_components,
      (select count(*)::integer from public.component_bundles bundle
        where bundle.slug like 'byfpv-test-%') as public_bundles,
      (
        select count(*)::integer
        from private.provider_product_market_offers offer
        join fixture_products fixture on fixture.id = offer.provider_product_id
      ) as market_offers
  `;

  return {
    nominal,
    builderSupportFixtures,
    scenarios,
    publicScenarios,
    publicBundleScenarios,
    historicalSavedConfiguration,
    counts,
  };
}

export async function verifyPublishedReviewFixtures() {
  const privateFixtures = await verifyPrivateReviewFixtures();
  const expectedById = new Map(
    expectedNominalProducts.map((product) => [product.id, product]),
  );
  const nominalPublications = await sql`
    select
      product.id,
      product.reviewed_category,
      publication.publication_status,
      publication.structured_spec_source_event_id,
      component.slug as component_slug,
      component.model as component_model,
      component.catalog_status as component_catalog_status,
      component.price_cents as component_price_cents,
      component.specifications as component_specifications,
      bundle.slug as bundle_slug,
      bundle.model as bundle_model,
      bundle.catalog_status as bundle_catalog_status,
      bundle.total_weight_grams,
      count(item.role)::integer as bundle_item_count,
      array_agg(item.role order by item.role) filter (where item.role is not null) as bundle_roles,
      bundle_offer.country_code as bundle_offer_country_code,
      bundle_offer.availability_status as bundle_offer_availability_status,
      bundle_offer.price_amount as bundle_offer_price_amount,
      bundle_offer.price_currency as bundle_offer_price_currency,
      bundle_offer.affiliate_url as bundle_offer_affiliate_url,
      provider_offer.country_code as provider_offer_country_code,
      provider_offer.availability_status as provider_offer_availability_status,
      provider_offer.price_amount as provider_offer_price_amount,
      provider_offer.price_currency as provider_offer_price_currency,
      provider_offer.affiliate_url as provider_offer_affiliate_url
    from private.provider_products product
    join private.provider_product_publications publication
      on publication.provider_product_id = product.id
    left join public.components component
      on component.id = publication.public_component_id
    left join public.component_bundles bundle
      on bundle.id = publication.public_bundle_id
    left join public.component_bundle_items item
      on item.bundle_id = bundle.id
    left join public.component_bundle_market_offers bundle_offer
      on bundle_offer.public_bundle_id = bundle.id
     and bundle_offer.country_code = 'FR'
    left join private.provider_product_market_offers provider_offer
      on provider_offer.provider_product_id = product.id
     and provider_offer.country_code = 'FR'
    where product.external_product_id like 'byfpv-test-lab-%'
    group by
      product.id,
      product.reviewed_category,
      publication.publication_status,
      publication.structured_spec_source_event_id,
      component.slug,
      component.model,
      component.catalog_status,
      component.price_cents,
      component.specifications,
      bundle.slug,
      bundle.model,
      bundle.catalog_status,
      bundle.total_weight_grams,
      bundle_offer.country_code,
      bundle_offer.availability_status,
      bundle_offer.price_amount,
      bundle_offer.price_currency,
      bundle_offer.affiliate_url,
      provider_offer.country_code,
      provider_offer.availability_status,
      provider_offer.price_amount,
      provider_offer.price_currency,
      provider_offer.affiliate_url
    order by product.id
  `;

  if (
    nominalPublications.length !== expectedNominalProducts.length ||
    nominalPublications.some((row) => {
      const expected = expectedById.get(row.id);

      return (
      expected === undefined ||
      row.publication_status !== "published" ||
      !row.structured_spec_source_event_id ||
      row.provider_offer_country_code !== "FR" ||
      row.provider_offer_availability_status !== "available" ||
      row.provider_offer_price_amount !== expected.price ||
      row.provider_offer_price_currency !== "EUR" ||
      !row.provider_offer_affiliate_url?.startsWith(
        "https://byfpv-test.invalid/affiliate/",
      ) ||
      (row.reviewed_category === "fc-esc-stack"
        ? row.bundle_slug !== expected.slug ||
          row.bundle_model !== expected.model ||
          row.bundle_catalog_status !== "active" ||
          row.bundle_item_count !== 2 ||
          JSON.stringify(row.bundle_roles) !==
            JSON.stringify(["esc", "flight-controller"]) ||
          Number(row.total_weight_grams) !== 25 ||
          row.bundle_offer_country_code !== "FR" ||
          row.bundle_offer_availability_status !== "available" ||
          row.bundle_offer_price_amount !== "94.90" ||
          row.bundle_offer_price_currency !== "EUR" ||
          !row.bundle_offer_affiliate_url?.startsWith(
            "https://byfpv-test.invalid/affiliate/",
          )
        : row.component_slug !== expected.slug ||
          row.component_model !== expected.model ||
          row.component_catalog_status !== "active" ||
          row.component_price_cents !== expected.priceCents ||
          row.component_specifications === null)
      );
    })
  ) {
    throw new Error(
      "Les publications nominales actives, leurs snapshots ou le bundle FC + ESC ne correspondent pas au workflow publié attendu.",
    );
  }

  const slugConflictFixture = await sql`
    select
      product.id as provider_product_id,
      publication.id as publication_id,
      component.id as public_component_id,
      component.slug,
      component.catalog_status
    from private.provider_products product
    left join private.provider_product_publications publication
      on publication.provider_product_id = product.id
    cross join public.components component
    where product.external_product_id =
      'byfpv-test-scenario-slug-conflict-v1'
      and component.id = ${uuid("76", 4)}
  `;
  if (
    slugConflictFixture.length !== 1 ||
    slugConflictFixture[0].provider_product_id !== uuid("72", 4) ||
    slugConflictFixture[0].publication_id !== null ||
    slugConflictFixture[0].public_component_id !== uuid("76", 4) ||
    slugConflictFixture[0].slug !==
      "byfpv-test-scenario-slug-conflict" ||
    slugConflictFixture[0].catalog_status !== "withdrawn"
  ) {
    throw new Error(
      "La réservation de slug du scénario de conflit doit rester retirée du catalogue actif.",
    );
  }

  const activeFixturePropellers = await sql`
    select component.slug, component.model
    from public.components component
    join public.component_categories category
      on category.id = component.category_id
    where category.slug = 'propeller'
      and component.brand = 'ByFPV Test Lab'
      and component.catalog_status = 'active'
      and component.slug like 'byfpv-test-%'
    order by component.slug
  `;
  if (
    activeFixturePropellers.length !== 1 ||
    activeFixturePropellers[0].slug !== "byfpv-test-lab-5x4-3x3" ||
    activeFixturePropellers[0].model !== "5x4.3x3"
  ) {
    throw new Error(
      "L’hélice nominale 5x4.3x3 doit être la seule fixture Propeller active.",
    );
  }

  const publishedBuilderSupport = await sql`
    select
      product.id as provider_product_id,
      product.external_product_id,
      category.slug as category_slug,
      component.id as public_component_id,
      component.slug,
      component.model,
      component.price_cents,
      component.specifications,
      component.catalog_status,
      publication.publication_status,
      offer.country_code,
      offer.availability_status,
      offer.price_amount,
      offer.price_currency,
      offer.affiliate_url
    from private.provider_products product
    join private.provider_product_publications publication
      on publication.provider_product_id = product.id
    join public.components component
      on component.id = publication.public_component_id
    join public.component_categories category
      on category.id = component.category_id
    join private.provider_product_market_offers offer
      on offer.provider_product_id = product.id
     and offer.country_code = 'FR'
    where product.external_product_id like 'byfpv-test-builder-%'
    order by category.slug
  `;
  const expectedPublishedBuilderSupportById = new Map(
    builderSupportProducts.map((product) => [
      product.providerProductId,
      product,
    ]),
  );
  if (
    publishedBuilderSupport.length !== builderSupportProducts.length ||
    publishedBuilderSupport.some((row) => {
      const expected = expectedPublishedBuilderSupportById.get(
        row.provider_product_id,
      );
      return (
        !expected ||
        row.external_product_id !==
          `byfpv-test-builder-${expected.key}-v1` ||
        row.category_slug !== expected.key ||
        row.public_component_id !== expected.publicComponentId ||
        row.slug !== expected.slug ||
        row.model !== expected.model ||
        row.price_cents !== expected.priceCents ||
        canonicalJson(row.specifications) !==
          canonicalJson(expected.specifications) ||
        row.catalog_status !== "active" ||
        row.publication_status !== "published" ||
        row.country_code !== "FR" ||
        row.availability_status !== "available" ||
        row.price_amount !== expected.price ||
        row.price_currency !== "EUR" ||
        !row.affiliate_url?.startsWith(
          "https://byfpv-test.invalid/affiliate/builder/",
        )
      );
    })
  ) {
    throw new Error(
      "Les six composants publiés du golden path Builder sont incomplets.",
    );
  }

  const goldenPath = await sql`
    select
      frame.specifications as frame_specs,
      propeller.specifications as propeller_specs,
      motor.specifications as motor_specs,
      battery.specifications as battery_specs,
      bundle.mount_pattern_mm,
      bundle.total_weight_grams,
      bundle_offer.price_amount as stack_price,
      bundle_offer.affiliate_url as stack_affiliate_url,
      jsonb_object_agg(item.role, item.specifications) as stack_items
    from public.components frame
    cross join public.components propeller
    cross join public.components motor
    cross join public.components battery
    cross join public.component_bundles bundle
    join public.component_bundle_items item on item.bundle_id = bundle.id
    join public.component_bundle_market_offers bundle_offer
      on bundle_offer.public_bundle_id = bundle.id
     and bundle_offer.country_code = 'FR'
    where frame.slug = 'byfpv-test-lab-apex-evo-5'
      and propeller.slug = 'byfpv-test-lab-5x4-3x3'
      and motor.slug = 'byfpv-test-lab-2207-1950kv'
      and battery.slug = 'byfpv-test-lab-6s-1300mah'
      and bundle.slug = 'byfpv-test-lab-core-f7-55a-stack'
      and frame.catalog_status = 'active'
      and propeller.catalog_status = 'active'
      and motor.catalog_status = 'active'
      and battery.catalog_status = 'active'
      and bundle.catalog_status = 'active'
    group by
      frame.specifications,
      propeller.specifications,
      motor.specifications,
      battery.specifications,
      bundle.mount_pattern_mm,
      bundle.total_weight_grams,
      bundle_offer.price_amount,
      bundle_offer.affiliate_url
  `;
  const golden = goldenPath[0];
  if (
    goldenPath.length !== 1 ||
    golden.frame_specs.stack_mount_patterns_mm?.[0] !== "30.5x30.5" ||
    golden.frame_specs.motor_mount_patterns_mm?.[0] !== "16x16" ||
    Number(golden.propeller_specs.diameter_inches) !== 5 ||
    golden.propeller_specs.mount_type !== "standard-shaft" ||
    golden.motor_specs.mount_pattern_mm !== "16x16" ||
    golden.motor_specs.propeller_mount_type !== "standard-shaft" ||
    Number(golden.battery_specs.cell_count) !== 6 ||
    golden.mount_pattern_mm !== "30.5x30.5" ||
    Number(golden.total_weight_grams) !== 25 ||
    golden.stack_price !== "94.90" ||
    !golden.stack_affiliate_url?.startsWith(
      "https://byfpv-test.invalid/affiliate/",
    ) ||
    golden.stack_items["flight-controller"]?.mount_pattern_mm !==
      "30.5x30.5" ||
    golden.stack_items.esc?.mount_pattern_mm !== "30.5x30.5"
  ) {
    throw new Error(
      "Le golden path Apex EVO 5 → Core F7 55A Stack n’est pas publié avec ses spécifications compatibles.",
    );
  }

  const activeEquivalentStacks = await sql`
    select bundle.slug
    from public.component_bundles bundle
    join public.component_bundle_market_offers offer
      on offer.public_bundle_id = bundle.id
     and offer.country_code = 'FR'
    where bundle.catalog_status = 'active'
      and bundle.total_weight_grams = 25
      and offer.availability_status = 'available'
      and offer.price_amount = '94.90'
    order by bundle.slug
  `;
  if (
    activeEquivalentStacks.length !== 1 ||
    activeEquivalentStacks[0].slug !==
      "byfpv-test-lab-core-f7-55a-stack"
  ) {
    throw new Error(
      "Le catalogue actif contient encore un doublon de Core F7 55A Stack.",
    );
  }

  const catalogVariants = await sql`
    select
      (
        select count(*)::integer
        from public.components component
        join private.provider_product_publications publication
          on publication.public_component_id = component.id
        join private.provider_product_market_offers offer
          on offer.provider_product_id = publication.provider_product_id
         and offer.country_code = 'FR'
        where component.slug in (
          'byfpv-test-lab-4s-1500mah',
          'byfpv-test-lab-2s-incompatible-battery',
          'byfpv-test-lab-compact-20x20-frame',
          'byfpv-test-lab-2207-1750kv-alternative-motor'
        )
          and component.catalog_status = 'active'
          and publication.publication_status = 'published'
          and offer.availability_status = 'available'
      ) as component_count,
      (
        select count(*)::integer
        from public.component_bundles bundle
        join public.component_bundle_market_offers offer
          on offer.public_bundle_id = bundle.id
         and offer.country_code = 'FR'
        where bundle.slug in (
          'byfpv-test-lab-mini-f7-45a-stack',
          'byfpv-test-lab-invalid-cell-range-stack'
        )
          and bundle.catalog_status = 'active'
          and offer.availability_status = 'available'
      ) as bundle_count
  `;
  if (
    catalogVariants[0]?.component_count !== 4 ||
    catalogVariants[0]?.bundle_count !== 2
  ) {
    throw new Error(
      "Les variantes compatibles et incompatibles du catalogue de test sont incomplètes.",
    );
  }

  return {
    ...privateFixtures,
    nominalPublications,
    slugConflictFixture: slugConflictFixture[0],
    activeFixturePropellers,
    publishedBuilderSupport,
    goldenPath: golden,
    activeEquivalentStacks,
    catalogVariants: catalogVariants[0],
  };
}

export const verifyReviewFixtures = verifyPrivateReviewFixtures;

export async function closeReviewFixtureDatabase() {
  await sql.end();
}
