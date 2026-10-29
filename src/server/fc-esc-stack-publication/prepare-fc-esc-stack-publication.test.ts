import { describe, expect, expectTypeOf, it } from "vitest";
import type { ComponentBundleItemForRole } from "../../features/catalog/component-bundle";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import {
  FC_ESC_STACK_PUBLICATION_QUALITY_VERSION,
  prepareFcEscStackPublication,
  type FcEscStackPublicationBlockerCode,
  type FcEscStackPublicationDraft,
  type PublishableFcEscStack,
} from ".";

const flightControllerSpecifications: FlightControllerSpecifications = {
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "BMI270",
  uart_count: 5,
  motor_output_count: 8,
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

function validDraft(
  overrides: Partial<FcEscStackPublicationDraft> = {},
): FcEscStackPublicationDraft {
  return {
    providerProductId: "provider-stack-1",
    bundleType: "fc-esc-stack",
    integrationMode: "two-board-stack",
    brand: "ByFPV",
    model: "F405 50A Stack",
    slug: "byfpv-f405-50a-stack",
    description: "A complete FC and ESC stack.",
    imageUrl: "https://example.com/stack.jpg",
    mountPatternMm: "30.5x30.5",
    fcEscConnection: "board-to-board",
    stackHeightMm: 13,
    totalWeightGrams: 23,
    items: [
      {
        role: "flight-controller",
        specifications: { ...flightControllerSpecifications },
      },
      { role: "esc", specifications: { ...escSpecifications } },
    ],
    ...overrides,
  };
}

function prepare(overrides: Partial<FcEscStackPublicationDraft> = {}) {
  return prepareFcEscStackPublication(validDraft(overrides));
}

function blockerCodes(
  overrides: Partial<FcEscStackPublicationDraft> = {},
) {
  return prepare(overrides).readiness.blockers.map((item) => item.code);
}

function specificationsItems(
  flightController: FlightControllerSpecifications,
  esc: EscSpecifications,
) {
  return [
    { role: "flight-controller", specifications: flightController },
    { role: "esc", specifications: esc },
  ] as const;
}

describe("prepareFcEscStackPublication", () => {
  it("prepares a complete coherent two-board stack", () => {
    const result = prepare();

    expect(result.readiness.ready).toBe(true);
    expect(result.readiness.blockers).toEqual([]);
    expect(result.readiness.publishable).toMatchObject({
      bundleType: "fc-esc-stack",
      integrationMode: "two-board-stack",
      catalogStatus: "active",
      withdrawnAt: null,
      totalWeightGrams: 23,
      items: {
        flightController: { role: "flight-controller" },
        esc: { role: "esc" },
      },
    });
    expect(result.quality.canProceedToPublicationValidation).toBe(true);
  });

  it("prepares an AIO with two logical projections and an integrated connection", () => {
    const result = prepare({
      integrationMode: "aio",
      fcEscConnection: "integrated",
      stackHeightMm: null,
    });

    expect(result.readiness.ready).toBe(true);
    expect(result.readiness.publishable?.items.flightController.role).toBe(
      "flight-controller",
    );
    expect(result.readiness.publishable?.items.esc.role).toBe("esc");
    expect(result.quality.warnings.map((item) => item.code)).not.toContain(
      "missing-stack-height",
    );
  });

  it("accepts different battery ranges when their intersection is non-empty", () => {
    const items = specificationsItems(
      {
        ...flightControllerSpecifications,
        min_battery_cells: 2,
        max_battery_cells: 6,
      },
      { ...escSpecifications, min_battery_cells: 4, max_battery_cells: 8 },
    );

    expect(prepare({ items }).readiness.ready).toBe(true);
  });

  it("accepts a flight controller with more motor outputs than the ESC", () => {
    const items = specificationsItems(
      { ...flightControllerSpecifications, motor_output_count: 8 },
      { ...escSpecifications, motor_output_count: 4 },
    );

    expect(prepare({ items }).readiness.ready).toBe(true);
  });

  it("trims publication text without changing its business casing", () => {
    const result = prepare({
      providerProductId: "  Provider-STACK-1  ",
      brand: "  SpeedyBee  ",
      model: "  F405 V4 Stack  ",
      slug: "  speedybee-f405-v4-stack  ",
      description: "  Betaflight FC + BLHeli ESC  ",
      imageUrl: "  https://example.com/Stack.JPG  ",
      mountPatternMm: "  30.5x30.5  ",
      fcEscConnection: "  board-to-board  ",
    });

    expect(result.readiness.publishable).toMatchObject({
      brand: "SpeedyBee",
      model: "F405 V4 Stack",
      slug: "speedybee-f405-v4-stack",
      description: "Betaflight FC + BLHeli ESC",
      imageUrl: "https://example.com/Stack.JPG",
      mountPatternMm: "30.5x30.5",
      fcEscConnection: "board-to-board",
    });
  });

  it.each([
    ["providerProductId", "missing-provider-product-id"],
    ["brand", "missing-brand"],
    ["model", "missing-model"],
    ["slug", "missing-slug"],
    ["mountPatternMm", "missing-mount-pattern"],
    ["fcEscConnection", "invalid-connection"],
  ] as const)("blocks an empty required %s", (field, expectedCode) => {
    expect(blockerCodes({ [field]: "   " })).toContain(expectedCode);
  });

  it("blocks an unsupported bundle type", () => {
    expect(blockerCodes({ bundleType: "component" })).toContain(
      "invalid-bundle-type",
    );
  });

  it("blocks an unsupported integration mode", () => {
    expect(blockerCodes({ integrationMode: "hybrid" })).toContain(
      "invalid-integration-mode",
    );
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "blocks invalid total weight %s",
    (totalWeightGrams) => {
      expect(blockerCodes({ totalWeightGrams })).toContain(
        "invalid-total-weight",
      );
    },
  );

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    "blocks invalid stack height %s",
    (stackHeightMm) => {
      expect(blockerCodes({ stackHeightMm })).toContain("invalid-stack-height");
    },
  );

  it("accepts a null stack height", () => {
    expect(prepare({ stackHeightMm: null }).readiness.ready).toBe(true);
  });

  it("blocks an AIO whose connection is not integrated", () => {
    expect(
      blockerCodes({ integrationMode: "aio", fcEscConnection: "soldered" }),
    ).toContain("invalid-connection");
  });

  it("blocks a two-board stack whose connection is integrated", () => {
    expect(blockerCodes({ fcEscConnection: "integrated" })).toContain(
      "invalid-connection",
    );
  });

  it("blocks a missing flight-controller member", () => {
    expect(
      blockerCodes({
        items: [{ role: "esc", specifications: escSpecifications }],
      }),
    ).toContain("missing-flight-controller");
  });

  it("blocks a missing ESC member", () => {
    expect(
      blockerCodes({
        items: [
          {
            role: "flight-controller",
            specifications: flightControllerSpecifications,
          },
        ],
      }),
    ).toContain("missing-esc");
  });

  it("blocks an unknown member role", () => {
    expect(
      blockerCodes({
        items: [
          ...validDraft().items,
          { role: "motor", specifications: {} },
        ],
      }),
    ).toContain("invalid-member-role");
  });

  it.each(["flight-controller", "esc"])(
    "blocks a duplicated %s role",
    (role) => {
      const specifications =
        role === "flight-controller"
          ? flightControllerSpecifications
          : escSpecifications;
      expect(
        blockerCodes({
          items: [
            ...validDraft().items,
            { role, specifications },
          ],
        }),
      ).toContain("duplicate-member-role");
    },
  );

  it.each([
    { uart_count: 0 },
    { min_battery_cells: 7, max_battery_cells: 6 },
    { has_osd: "true" },
  ])("blocks invalid canonical flight-controller specs: %o", (invalid) => {
    const items = specificationsItems(
      { ...flightControllerSpecifications, ...invalid } as FlightControllerSpecifications,
      escSpecifications,
    );
    expect(blockerCodes({ items })).toContain(
      "invalid-flight-controller-specifications",
    );
  });

  it.each([
    { continuous_current_amps: 0 },
    { burst_current_amps: 40 },
    { min_battery_cells: 7, max_battery_cells: 6 },
  ])("blocks invalid canonical ESC specs: %o", (invalid) => {
    const items = specificationsItems(flightControllerSpecifications, {
      ...escSpecifications,
      ...invalid,
    });
    expect(blockerCodes({ items })).toContain("invalid-esc-specifications");
  });

  it("blocks a flight-controller mount pattern mismatch", () => {
    const items = specificationsItems(
      { ...flightControllerSpecifications, mount_pattern_mm: "20x20" },
      escSpecifications,
    );
    const mismatches = prepare({ items }).readiness.blockers.filter(
      (item) => item.code === "mount-pattern-mismatch",
    );

    expect(mismatches).toHaveLength(1);
    expect(mismatches[0]?.details).toEqual({ role: "flight-controller" });
  });

  it("blocks an ESC mount pattern mismatch", () => {
    const items = specificationsItems(flightControllerSpecifications, {
      ...escSpecifications,
      mount_pattern_mm: "20x20",
    });
    const mismatches = prepare({ items }).readiness.blockers.filter(
      (item) => item.code === "mount-pattern-mismatch",
    );

    expect(mismatches).toHaveLength(1);
  });

  it("does not block a flight-controller mount pattern given as an equivalent notation", () => {
    const items = specificationsItems(
      { ...flightControllerSpecifications, mount_pattern_mm: "30x30" },
      escSpecifications,
    );
    const mismatches = prepare({ items }).readiness.blockers.filter(
      (item) => item.code === "mount-pattern-mismatch",
    );

    expect(mismatches).toHaveLength(0);
  });

  it("does not block an ESC mount pattern given as an equivalent notation", () => {
    const items = specificationsItems(flightControllerSpecifications, {
      ...escSpecifications,
      mount_pattern_mm: "30x30",
    });
    const mismatches = prepare({ items }).readiness.blockers.filter(
      (item) => item.code === "mount-pattern-mismatch",
    );

    expect(mismatches).toHaveLength(0);
  });

  it("blocks battery ranges without an intersection", () => {
    const items = specificationsItems(
      {
        ...flightControllerSpecifications,
        min_battery_cells: 2,
        max_battery_cells: 4,
      },
      { ...escSpecifications, min_battery_cells: 5, max_battery_cells: 8 },
    );

    expect(blockerCodes({ items })).toContain("battery-range-mismatch");
  });

  it("blocks insufficient flight-controller motor outputs", () => {
    const items = specificationsItems(
      { ...flightControllerSpecifications, motor_output_count: 4 },
      { ...escSpecifications, motor_output_count: 8 },
    );

    expect(blockerCodes({ items })).toContain("insufficient-motor-outputs");
  });

  it("keeps optional omissions as deterministic non-blocking quality warnings", () => {
    const first = prepare({
      description: "   ",
      imageUrl: null,
      stackHeightMm: null,
    });
    const second = prepare({
      description: null,
      imageUrl: " ",
      stackHeightMm: null,
    });

    expect(first.readiness.ready).toBe(true);
    expect(first.quality.version).toBe(FC_ESC_STACK_PUBLICATION_QUALITY_VERSION);
    expect(first.quality.canProceedToPublicationValidation).toBe(true);
    expect(first.quality.warnings.map((item) => item.code)).toEqual([
      "missing-description",
      "missing-image",
      "missing-stack-height",
    ]);
    expect(first.quality.warnings.map((item) => item.fingerprint)).toEqual(
      second.quality.warnings.map((item) => item.fingerprint),
    );
  });

  it("never lets quality make a blocked draft publishable", () => {
    const result = prepare({ brand: " " });

    expect(result.quality.warnings).toEqual([]);
    expect(result.quality.blockers.map((item) => item.code)).toEqual([
      "missing-brand",
    ]);
    expect(result.readiness.ready).toBe(false);
    expect(result.readiness.publishable).toBeNull();
    expect(result.quality.canProceedToPublicationValidation).toBe(false);
  });

  it("returns no price, offer, affiliation, ids, or generated timestamps", () => {
    const publishable = prepare().readiness.publishable;

    expect(publishable).not.toBeNull();
    expect(Object.keys(publishable ?? {}).sort()).toEqual(
      [
        "brand",
        "bundleType",
        "catalogStatus",
        "description",
        "fcEscConnection",
        "imageUrl",
        "integrationMode",
        "items",
        "model",
        "mountPatternMm",
        "slug",
        "stackHeightMm",
        "totalWeightGrams",
        "withdrawnAt",
      ].sort(),
    );
    for (const forbidden of [
      "price",
      "priceCents",
      "marketOffer",
      "affiliateUrl",
      "countryCode",
      "id",
      "createdAt",
      "updatedAt",
    ]) {
      expect(publishable).not.toHaveProperty(forbidden);
    }
  });

  it("returns exactly one correlated flight-controller and ESC item", () => {
    const publishable = prepare().readiness.publishable;

    expect(Object.keys(publishable?.items ?? {})).toEqual([
      "flightController",
      "esc",
    ]);
    expectTypeOf<
      NonNullable<PublishableFcEscStack["items"]>["flightController"]["specifications"]
    >().toEqualTypeOf<FlightControllerSpecifications>();
    expectTypeOf<
      NonNullable<PublishableFcEscStack["items"]>["esc"]["specifications"]
    >().toEqualTypeOf<EscSpecifications>();
  });

  it("rejects swapping ESC and flight-controller specifications at compile time", () => {
    function acceptFlightController(
      specifications: ComponentBundleItemForRole<"flight-controller">["specifications"],
    ) {
      return specifications;
    }
    function acceptEsc(
      specifications: ComponentBundleItemForRole<"esc">["specifications"],
    ) {
      return specifications;
    }

    if (false) {
      // @ts-expect-error ESC specifications cannot be assigned to the FC role.
      acceptFlightController(escSpecifications);
      // @ts-expect-error FC specifications cannot be assigned to the ESC role.
      acceptEsc(flightControllerSpecifications);
    }
    expect(true).toBe(true);
  });

  it("does not mutate the input draft", () => {
    const draft = validDraft({
      brand: "  ByFPV  ",
      description: "  Description  ",
    });
    const snapshot = structuredClone(draft);

    prepareFcEscStackPublication(draft);

    expect(draft).toEqual(snapshot);
  });

  it("detaches and freezes the validated result from later draft mutations", () => {
    const mutableFlightController = { ...flightControllerSpecifications };
    const mutableEsc = { ...escSpecifications };
    const items = [
      {
        role: "flight-controller",
        specifications: mutableFlightController,
      },
      { role: "esc", specifications: mutableEsc },
    ];
    const result = prepare({ items });
    const publishable = result.readiness.publishable;

    mutableFlightController.mcu = "F722";
    mutableEsc.firmware = "AM32";

    expect(publishable?.items.flightController.specifications.mcu).toBe("F405");
    expect(publishable?.items.esc.specifications.firmware).toBe("BLHeli_32");
    expect(Object.isFrozen(publishable)).toBe(true);
    expect(Object.isFrozen(publishable?.items)).toBe(true);
    expect(
      Object.isFrozen(publishable?.items.flightController.specifications),
    ).toBe(true);
    expect(Object.isFrozen(publishable?.items.esc.specifications)).toBe(true);
  });

  it("exposes only stable blocker codes", () => {
    expectTypeOf<FcEscStackPublicationBlockerCode>().toMatchTypeOf<string>();
    expect(blockerCodes({ brand: " " })).toEqual(["missing-brand"]);
  });
});

describe("carte AIO de whoop : récepteur et VTX intégrés", () => {
  const radioReceiver = {
    role: "radio-receiver",
    specifications: { radio_protocol: "ELRS", frequency_band: "2.4 GHz", telemetry_supported: true, antenna_count: 1 },
  };
  const videoTransmitter = {
    role: "video-transmitter",
    specifications: {
      video_system: "Analog",
      frequency_band: "5.8 GHz",
      max_output_power_mw: 400,
      antenna_connector: null,
      includes_antenna: true,
    },
  };
  const aio = (extraItems: FcEscStackPublicationDraft["items"]) =>
    validDraft({
      integrationMode: "aio",
      fcEscConnection: "integrated",
      stackHeightMm: null,
      items: [...validDraft().items, ...extraItems],
    });

  it("publie l'AIO avec ses éléments intégrés", () => {
    const preparation = prepareFcEscStackPublication(aio([radioReceiver, videoTransmitter]));

    expect(preparation.readiness.ready).toBe(true);
    expect(preparation.readiness.publishable?.items.radioReceiver?.specifications.radio_protocol).toBe("ELRS");
    expect(preparation.readiness.publishable?.items.videoTransmitter?.specifications.includes_antenna).toBe(true);
  });

  it("refuse un élément intégré sur une stack à deux cartes", () => {
    const preparation = prepareFcEscStackPublication(
      validDraft({ items: [...validDraft().items, radioReceiver] }),
    );
    expect(preparation.readiness.blockers.map((blocker) => blocker.code)).toContain(
      "integrated-item-on-two-board-stack",
    );
  });

  it("refuse un récepteur intégré incomplet (bande manquante)", () => {
    const preparation = prepareFcEscStackPublication(
      aio([{ ...radioReceiver, specifications: { ...radioReceiver.specifications, frequency_band: null } }]),
    );
    expect(preparation.readiness.blockers.map((blocker) => blocker.code)).toContain(
      "invalid-integrated-radio-receiver-specifications",
    );
  });

  it("accepte un ESC sans courant de rafale publié", () => {
    const preparation = prepareFcEscStackPublication(
      validDraft({
        items: [
          validDraft().items[0]!,
          { role: "esc", specifications: { ...escSpecifications, burst_current_amps: null } },
        ],
      }),
    );
    expect(preparation.readiness.ready).toBe(true);
  });
});
