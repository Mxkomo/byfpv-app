import { readFileSync } from "node:fs";
import { describe, expect, expectTypeOf, it } from "vitest";
import type { EscSpecifications } from "./esc-specifications";
import type { FlightControllerSpecifications } from "./flight-controller-specifications";
import {
  COMPONENT_BUNDLE_CATALOG_STATUSES,
  COMPONENT_BUNDLE_INTEGRATION_MODES,
  COMPONENT_BUNDLE_ITEM_ROLES,
  COMPONENT_BUNDLE_TYPES,
  type ComponentBundleCatalogStatus,
  type ComponentBundleIntegrationMode,
  type ComponentBundleItem,
  type ComponentBundleItemForRole,
  type ComponentBundleItemRole,
  type ComponentBundleType,
  type FcEscStackBundle,
} from "./component-bundle";

const migrationPath =
  "supabase/migrations/20260722211500_create_component_bundles.sql";
const migration = readFileSync(migrationPath, "utf8");
const normalizedMigration = migration.replace(/\s+/g, " ");
const publicationMigration = readFileSync(
  "supabase/migrations/20260715165000_create_provider_product_publications.sql",
  "utf8",
).replace(/\s+/g, " ");

const flightControllerSpecifications: FlightControllerSpecifications = {
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "BMI270",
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

const escSpecifications: EscSpecifications = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 50,
  burst_current_amps: 60,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "BLHeli_32",
  power_connector_type: "XT60",
  esc_weight_grams: 15,
};

const createdAt = new Date("2026-07-22T12:00:00.000Z");
const flightControllerItem = {
  bundleId: "bundle-1",
  role: "flight-controller",
  specifications: flightControllerSpecifications,
  createdAt,
  updatedAt: createdAt,
} satisfies ComponentBundleItemForRole<"flight-controller">;
const escItem = {
  bundleId: "bundle-1",
  role: "esc",
  specifications: escSpecifications,
  createdAt,
  updatedAt: createdAt,
} satisfies ComponentBundleItemForRole<"esc">;

const bundle = {
  id: "bundle-1",
  bundleType: "fc-esc-stack",
  integrationMode: "two-board-stack",
  brand: "ByFPV Demo",
  model: "F405 50A Stack",
  slug: "byfpv-demo-f405-50a-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 13,
  totalWeightGrams: 23,
  catalogStatus: "active",
  withdrawnAt: null,
  createdAt,
  updatedAt: createdAt,
  items: {
    flightController: flightControllerItem,
    esc: escItem,
  },
} satisfies FcEscStackBundle;

describe("component bundle type contracts", () => {
  it("exposes the exact bundle types", () => {
    expect(COMPONENT_BUNDLE_TYPES).toEqual(["fc-esc-stack"]);
    expectTypeOf<ComponentBundleType>().toEqualTypeOf<"fc-esc-stack">();
  });

  it("exposes the exact integration modes", () => {
    expect(COMPONENT_BUNDLE_INTEGRATION_MODES).toEqual([
      "two-board-stack",
      "aio",
    ]);
    expectTypeOf<ComponentBundleIntegrationMode>().toEqualTypeOf<
      "two-board-stack" | "aio"
    >();
  });

  it("exposes the exact catalog statuses", () => {
    expect(COMPONENT_BUNDLE_CATALOG_STATUSES).toEqual([
      "active",
      "withdrawn",
    ]);
    expectTypeOf<ComponentBundleCatalogStatus>().toEqualTypeOf<
      "active" | "withdrawn"
    >();
  });

  it("exposes the exact item roles", () => {
    expect(COMPONENT_BUNDLE_ITEM_ROLES).toEqual([
      "flight-controller",
      "esc",
    ]);
    expectTypeOf<ComponentBundleItemRole>().toEqualTypeOf<
      "flight-controller" | "esc"
    >();
  });

  it("correlates each role with its canonical specifications", () => {
    expectTypeOf<
      ComponentBundleItemForRole<"flight-controller">["specifications"]
    >().toEqualTypeOf<FlightControllerSpecifications>();
    expectTypeOf<
      ComponentBundleItemForRole<"esc">["specifications"]
    >().toEqualTypeOf<EscSpecifications>();
    expectTypeOf<ComponentBundleItem>().toEqualTypeOf<
      | ComponentBundleItemForRole<"flight-controller">
      | ComponentBundleItemForRole<"esc">
    >();
  });

  it("rejects specifications from the other role at compile time", () => {
    function acceptFlightControllerSpecifications(
      specifications: ComponentBundleItemForRole<"flight-controller">["specifications"],
    ) {
      return specifications;
    }
    function acceptEscSpecifications(
      specifications: ComponentBundleItemForRole<"esc">["specifications"],
    ) {
      return specifications;
    }

    if (false) {
      // @ts-expect-error ESC specifications cannot describe a flight-controller item.
      acceptFlightControllerSpecifications(escSpecifications);
      // @ts-expect-error Flight-controller specifications cannot describe an ESC item.
      acceptEscSpecifications(flightControllerSpecifications);
    }

    expect(true).toBe(true);
  });

  it("requires exactly one named flight-controller and esc member", () => {
    expect(Object.keys(bundle.items)).toEqual(["flightController", "esc"]);
    expectTypeOf<keyof FcEscStackBundle["items"]>().toEqualTypeOf<
      "flightController" | "esc"
    >();
    expect(bundle.items.flightController.role).toBe("flight-controller");
    expect(bundle.items.esc.role).toBe("esc");
  });
});

describe("component bundle migration contract", () => {
  it("creates the bundle and item tables atomically", () => {
    expect(normalizedMigration).toContain("begin;");
    expect(normalizedMigration).toContain(
      "create table public.component_bundles",
    );
    expect(normalizedMigration).toContain(
      "create table public.component_bundle_items",
    );
    expect(normalizedMigration).toContain("commit;");
  });

  it("declares the exact bundle enum-like constraints", () => {
    expect(normalizedMigration).toContain(
      "bundle_type in ('fc-esc-stack')",
    );
    expect(normalizedMigration).toContain(
      "integration_mode in ('two-board-stack', 'aio')",
    );
    expect(normalizedMigration).toContain(
      "catalog_status in ('active', 'withdrawn')",
    );
  });

  it("declares non-blank commercial and integration text", () => {
    for (const column of [
      "brand",
      "model",
      "slug",
      "mount_pattern_mm",
      "fc_esc_connection",
    ]) {
      expect(normalizedMigration).toContain(`btrim(${column}) <> ''`);
    }
  });

  it("declares positive bundle measurements", () => {
    expect(normalizedMigration).toContain(
      "stack_height_mm is null or stack_height_mm > 0",
    );
    expect(normalizedMigration).toContain("total_weight_grams > 0");
  });

  it("declares coherent active and withdrawn states", () => {
    expect(normalizedMigration).toContain(
      "catalog_status = 'active' and withdrawn_at is null",
    );
    expect(normalizedMigration).toContain(
      "catalog_status = 'withdrawn' and withdrawn_at is not null",
    );
  });

  it("declares coherent integration and connection modes", () => {
    expect(normalizedMigration).toContain(
      "integration_mode = 'aio' and fc_esc_connection = 'integrated'",
    );
    expect(normalizedMigration).toContain(
      "integration_mode = 'two-board-stack' and fc_esc_connection <> 'integrated'",
    );
  });

  it("declares a unique bundle slug", () => {
    expect(normalizedMigration).toContain("slug text not null unique");
  });

  it("declares item ownership, role uniqueness and canonical roles", () => {
    expect(normalizedMigration).toContain(
      "primary key (bundle_id, role)",
    );
    expect(normalizedMigration).toContain(
      "references public.component_bundles(id) on delete restrict",
    );
    expect(normalizedMigration).toContain(
      "references public.component_categories(slug) on delete restrict",
    );
    expect(normalizedMigration).toContain(
      "role in ('flight-controller', 'esc')",
    );
  });

  it("declares object-only item specifications", () => {
    expect(normalizedMigration).toContain(
      "jsonb_typeof(specifications) = 'object'",
    );
  });

  it("declares a deferred exact-member constraint for all item mutations", () => {
    expect(normalizedMigration).toContain("create constraint trigger");
    expect(normalizedMigration.match(/deferrable initially deferred/g)).toHaveLength(
      2,
    );
    expect(normalizedMigration).toContain(
      "after insert or update or delete on public.component_bundle_items",
    );
    expect(normalizedMigration).toContain(
      "array[old.bundle_id, new.bundle_id]",
    );
    expect(normalizedMigration).toContain("member_count <> 2");
    expect(normalizedMigration).toContain("flight_controller_count <> 1");
    expect(normalizedMigration).toContain("esc_count <> 1");
  });

  it("adds a restrictive optional bundle publication target", () => {
    expect(normalizedMigration).toContain("add column public_bundle_id uuid");
    expect(normalizedMigration).toContain(
      "foreign key (public_bundle_id) references public.component_bundles(id) on delete restrict",
    );
    expect(normalizedMigration).toContain(
      "num_nonnulls(public_component_id, public_bundle_id) <= 1",
    );
  });

  it("preserves publication target semantics for every status", () => {
    expect(normalizedMigration).toContain(
      "publication_status = 'unpublished' and published_at is null and withdrawn_at is null",
    );
    expect(normalizedMigration).toContain(
      "publication_status = 'published' and num_nonnulls(public_component_id, public_bundle_id) = 1 and published_at is not null and withdrawn_at is null",
    );
    expect(normalizedMigration).toContain(
      "publication_status = 'withdrawn' and withdrawn_at is not null",
    );
  });

  it("matches the existing non-unique public target index semantics", () => {
    expect(publicationMigration).toContain(
      "create index provider_product_publications_public_component_id_idx",
    );
    expect(publicationMigration).not.toContain(
      "create unique index provider_product_publications_public_component_id_idx",
    );
    expect(normalizedMigration).toContain(
      "create index provider_product_publications_public_bundle_id_idx",
    );
    expect(normalizedMigration).not.toContain(
      "create unique index provider_product_publications_public_bundle_id_idx",
    );
  });

  it("adds exclusive previous and next bundle event targets", () => {
    expect(normalizedMigration).toContain(
      "add column previous_public_bundle_id uuid",
    );
    expect(normalizedMigration).toContain(
      "add column next_public_bundle_id uuid",
    );
    expect(normalizedMigration).toContain(
      "num_nonnulls( previous_public_component_id, previous_public_bundle_id ) <= 1",
    );
    expect(normalizedMigration).toContain(
      "num_nonnulls( next_public_component_id, next_public_bundle_id ) <= 1",
    );
  });

  it("enables active-only public reads and no public writes", () => {
    expect(normalizedMigration).toContain(
      "alter table public.component_bundles enable row level security",
    );
    expect(normalizedMigration).toContain(
      "alter table public.component_bundle_items enable row level security",
    );
    expect(normalizedMigration).toContain(
      "using (catalog_status = 'active')",
    );
    expect(normalizedMigration).toContain(
      "bundle.catalog_status = 'active'",
    );
    expect(normalizedMigration).toContain(
      "revoke all privileges on table public.component_bundles from public, anon, authenticated",
    );
    expect(normalizedMigration).toContain(
      "revoke all privileges on table public.component_bundle_items from public, anon, authenticated",
    );
    expect(normalizedMigration).not.toMatch(/grant (insert|update|delete|all)/);
  });

  it("declares only non-redundant supporting indexes", () => {
    expect(normalizedMigration).toContain(
      "component_bundles_catalog_status_bundle_type_idx",
    );
    expect(normalizedMigration).toContain("component_bundle_items_role_idx");
    expect(normalizedMigration).not.toContain(
      "create index component_bundle_items_bundle_id_idx",
    );
  });

  it("leaves components, categories and market offers unchanged", () => {
    expect(normalizedMigration).not.toContain("alter table public.components");
    expect(normalizedMigration).not.toContain(
      "insert into public.component_categories",
    );
    expect(normalizedMigration).not.toContain(
      "provider_product_market_offers",
    );
    expect(normalizedMigration).toContain("public_component_id");
  });
});
