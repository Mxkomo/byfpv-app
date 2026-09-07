import {
  describe,
  expect,
  expectTypeOf,
  it,
} from "vitest";
import type {
  PublishBatteryProviderProductInput,
} from "../battery-publication";
import type { PublishEscProviderProductInput } from "../esc-publication";
import type { PublishFlightControllerProviderProductInput } from "../flight-controller-publication";
import type {
  PublishFrameProviderProductInput,
} from "../frame-publication";
import type {
  PublishMotorProviderProductInput,
} from "../motor-publication";
import type {
  PublishPropellerProviderProductInput,
} from "../propeller-publication";
import type {
  AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import type {
  ComponentPublicationExecutionArguments,
} from "../provider-product-component-lifecycle";
import { ComponentPublicationDomainError } from "../component-publication/component-publication-errors";
import {
  parseProviderProductComponentPublicationForm,
  ProviderProductComponentPublicationFormError,
  type ParsedProviderProductComponentPublicationForm,
  type ParsedProviderProductComponentPublicationFormFor,
  type ProviderProductComponentPublicationFormExecutionArguments,
} from ".";

type IsAssignable<From, To> = [From] extends [To] ? true : false;

type RuntimeParser = (input: {
  category: unknown;
  providerProductId: unknown;
  formData: FormData;
}) => ParsedProviderProductComponentPublicationForm;

const parseRuntime =
  parseProviderProductComponentPublicationForm as unknown as RuntimeParser;

const frameFingerprint = `frame-quality-v1:${"a".repeat(64)}`;
const motorFingerprint = `motor-quality-v1:${"b".repeat(64)}`;
const batteryFingerprint = `battery-quality-v1:${"c".repeat(64)}`;
const escFingerprint = `esc-quality-v1:${"d".repeat(64)}`;
const flightControllerFingerprint =
  `flight-controller-quality-v1:${"e".repeat(64)}`;

function formData(values: Record<string, string | readonly string[]>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) {
      for (const item of value) data.append(key, item);
    } else {
      data.set(key, value as string);
    }
  }

  return data;
}

function validFrameForm(
  overrides: Record<string, string | readonly string[]> = {},
) {
  return formData({
    intent: "publish",
    confirmPublication: "on",
    brand: "ImpulseRC",
    model: "Apex 5",
    slug: "impulserc-apex-5",
    description: "",
    imageUrl: "",
    wheelbase_mm: "225",
    max_prop_size_inches: "5",
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: ["19", "20"],
    frame_weight_grams: "118",
    frame_format: "freestyle-x",
    ...overrides,
  });
}

function validBatteryForm(
  overrides: Record<string, string | readonly string[]> = {},
) {
  return formData({
    intent: "publish",
    confirmPublication: "on",
    brand: "Tattu",
    model: "R-Line 4S 1300",
    slug: "tattu-r-line-4s-1300",
    description: "",
    imageUrl: "",
    chemistry: "LiPo",
    cell_count: "4",
    capacity_mah: "1300",
    continuous_discharge_c: "120",
    burst_discharge_c: "240",
    connector_type: "XT60",
    battery_weight_grams: "154.5",
    ...overrides,
  });
}

function validEscForm(
  overrides: Record<string, string | readonly string[]> = {},
) {
  return formData({
    intent: "publish",
    confirmPublication: "on",
    brand: "Hobbywing",
    model: "XRotor 60A 4-in-1",
    slug: "hobbywing-xrotor-60a-4in1",
    description: "",
    imageUrl: "",
    esc_type: "4-in-1",
    motor_output_count: "4",
    continuous_current_amps: "60",
    burst_current_amps: "80",
    min_battery_cells: "3",
    max_battery_cells: "6",
    mount_pattern_mm: "30.5x30.5",
    firmware: "BLHeli_32",
    power_connector_type: "XT60",
    esc_weight_grams: "17.5",
    ...overrides,
  });
}

function validFlightControllerForm(
  overrides: Record<string, string | readonly string[]> = {},
) {
  return formData({
    intent: "publish",
    confirmPublication: "on",
    brand: "SpeedyBee",
    model: "F405 V4",
    slug: "speedybee-f405-v4",
    description: "",
    imageUrl: "",
    controller_type: "standalone",
    mcu: "F405",
    gyro: "BMI270",
    uart_count: "5",
    motor_output_count: "8",
    min_battery_cells: "3",
    max_battery_cells: "6",
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: "false",
    blackbox_storage_mb: "16",
    has_barometer: "false",
    fc_weight_grams: "8.2",
    ...overrides,
  });
}

function validMotorForm(
  overrides: Record<string, string | readonly string[]> = {},
) {
  return formData({
    intent: "publish",
    confirmPublication: "on",
    brand: "T-Motor",
    model: "F60 Pro V",
    slug: "t-motor-f60-pro-v",
    description: "",
    imageUrl: "",
    stator_width_mm: "22",
    stator_height_mm: "7",
    kv: "1950",
    mount_pattern_mm: "16x16",
    propeller_mount_type: "M5",
    shaft_diameter_mm: "5",
    motor_weight_grams: "33.5",
    min_battery_cells: "4",
    max_battery_cells: "6",
    note: "",
    ...overrides,
  });
}

function validPropellerForm(
  overrides: Record<string, string | readonly string[]> = {},
) {
  return formData({
    intent: "publish",
    confirmPublication: "on",
    brand: "HQProp",
    model: "Ethix S5",
    slug: "hqprop-ethix-s5",
    description: "",
    imageUrl: "",
    diameter_inches: "5",
    pitch_inches: "3.1",
    blade_count: "3",
    shaft_hole_mm: "5",
    hub_thickness_mm: "6.5",
    propeller_weight_grams: "4.2",
    material: "polycarbonate",
    mount_type: "standard",
    ...overrides,
  });
}

function captureFormError(operation: () => unknown) {
  try {
    operation();
  } catch (error) {
    if (error instanceof ProviderProductComponentPublicationFormError) {
      return error;
    }
    throw error;
  }

  throw new Error("Expected publication form parsing to fail.");
}

describe("provider product component publication form types and contracts", () => {
  it("derives the exact available category union", () => {
    expectTypeOf<AvailableComponentPublicationCategory>().toEqualTypeOf<
      | "frame"
      | "motor"
      | "propeller"
      | "battery"
      | "fpv-camera"
      | "video-transmitter"
      | "video-antenna"
      | "digital-vtx-system"
      | "radio-receiver"
      | "gps-module"
      | "buzzer"
      | "esc"
      | "flight-controller"
    >();
  });

  it("derives battery execution arguments without clock", () => {
    expectTypeOf<
      ProviderProductComponentPublicationFormExecutionArguments<"battery">
    >().toEqualTypeOf<
      Omit<ComponentPublicationExecutionArguments<"battery">, "clock">
    >();
  });

  it("derives esc execution arguments without clock", () => {
    expectTypeOf<
      ProviderProductComponentPublicationFormExecutionArguments<"esc">
    >().toEqualTypeOf<
      Omit<ComponentPublicationExecutionArguments<"esc">, "clock">
    >();
  });

  it("derives frame execution arguments without clock", () => {
    expectTypeOf<
      ProviderProductComponentPublicationFormExecutionArguments<"frame">
    >().toEqualTypeOf<
      Omit<ComponentPublicationExecutionArguments<"frame">, "clock">
    >();
  });

  it("derives motor execution arguments without clock", () => {
    expectTypeOf<
      ProviderProductComponentPublicationFormExecutionArguments<"motor">
    >().toEqualTypeOf<
      Omit<ComponentPublicationExecutionArguments<"motor">, "clock">
    >();
  });

  it("derives propeller execution arguments without clock", () => {
    expectTypeOf<
      ProviderProductComponentPublicationFormExecutionArguments<"propeller">
    >().toEqualTypeOf<
      Omit<ComponentPublicationExecutionArguments<"propeller">, "clock">
    >();
  });

  it("does not expose a repository in execution arguments", () => {
    expectTypeOf<
      "repository" extends keyof ProviderProductComponentPublicationFormExecutionArguments<"frame">
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("does not expose a clock in execution arguments", () => {
    expectTypeOf<
      "clock" extends keyof ProviderProductComponentPublicationFormExecutionArguments<"motor">
        ? true
        : false
    >().toEqualTypeOf<false>();
    expectTypeOf<
      "expectedCategory" extends keyof ProviderProductComponentPublicationFormExecutionArguments<"motor">
        ? true
        : false
    >().toEqualTypeOf<false>();
  });

  it("keeps the parsed result discriminated by category", () => {
    type Expected =
      | ParsedProviderProductComponentPublicationFormFor<"battery">
      | ParsedProviderProductComponentPublicationFormFor<"fpv-camera">
      | ParsedProviderProductComponentPublicationFormFor<"video-transmitter">
      | ParsedProviderProductComponentPublicationFormFor<"video-antenna">
      | ParsedProviderProductComponentPublicationFormFor<"digital-vtx-system">
      | ParsedProviderProductComponentPublicationFormFor<"radio-receiver">
      | ParsedProviderProductComponentPublicationFormFor<"gps-module">
      | ParsedProviderProductComponentPublicationFormFor<"buzzer">
      | ParsedProviderProductComponentPublicationFormFor<"esc">
      | ParsedProviderProductComponentPublicationFormFor<"flight-controller">
      | ParsedProviderProductComponentPublicationFormFor<"frame">
      | ParsedProviderProductComponentPublicationFormFor<"motor">
      | ParsedProviderProductComponentPublicationFormFor<"propeller">;

    expectTypeOf<
      ParsedProviderProductComponentPublicationForm
    >().toEqualTypeOf<Expected>();
  });

  it("admits a battery request only with its correlated execution arguments", () => {
    type BatteryRequest = {
      category: "battery";
      intent: "publish";
      confirmed: true;
      executionArguments:
        ProviderProductComponentPublicationFormExecutionArguments<"battery">;
    };

    expectTypeOf<
      IsAssignable<
        BatteryRequest,
        ParsedProviderProductComponentPublicationForm
      >
    >().toEqualTypeOf<true>();
  });

  it("preserves all four publication inputs", () => {
    expectTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"battery">[
        "executionArguments"
      ]["input"]
    >().toEqualTypeOf<PublishBatteryProviderProductInput>();
    expectTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"flight-controller">[
        "executionArguments"
      ]["input"]
    >().toEqualTypeOf<PublishFlightControllerProviderProductInput>();
    expectTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"frame">[
        "executionArguments"
      ]["input"]
    >().toEqualTypeOf<PublishFrameProviderProductInput>();
    expectTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"motor">[
        "executionArguments"
      ]["input"]
    >().toEqualTypeOf<PublishMotorProviderProductInput>();
    expectTypeOf<
      ParsedProviderProductComponentPublicationFormFor<"propeller">[
        "executionArguments"
      ]["input"]
    >().toEqualTypeOf<PublishPropellerProviderProductInput>();
  });

  it("preserves acknowledgement and note differences", () => {
    type FrameInput =
      ParsedProviderProductComponentPublicationFormFor<"frame">[
        "executionArguments"
      ]["input"];
    type MotorInput =
      ParsedProviderProductComponentPublicationFormFor<"motor">[
        "executionArguments"
      ]["input"];
    type PropellerInput =
      ParsedProviderProductComponentPublicationFormFor<"propeller">[
        "executionArguments"
      ]["input"];

    expectTypeOf<FrameInput["acknowledgedQualityWarnings"]>().toEqualTypeOf<
      PublishFrameProviderProductInput["acknowledgedQualityWarnings"]
    >();
    expectTypeOf<MotorInput["acknowledgedQualityWarnings"]>().toEqualTypeOf<
      PublishMotorProviderProductInput["acknowledgedQualityWarnings"]
    >();
    expectTypeOf<
      PropellerInput["acknowledgedQualityWarningCodes"]
    >().toEqualTypeOf<
      PublishPropellerProviderProductInput["acknowledgedQualityWarningCodes"]
    >();
    expectTypeOf<MotorInput["note"]>().toEqualTypeOf<string | null | undefined>();
    expectTypeOf<"note" extends keyof FrameInput ? true : false>().toEqualTypeOf<false>();
    expectTypeOf<"note" extends keyof PropellerInput ? true : false>().toEqualTypeOf<false>();
  });
});

describe("esc publication form parsing", () => {
  it("parses preview and publish with the exact ten esc specifications", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "esc",
      providerProductId: " provider-product-esc ",
      formData: validEscForm({
        qualityWarningAcknowledgement: JSON.stringify({
          code: "missing-esc-title-signal",
          fingerprint: escFingerprint,
        }),
      }),
    });

    expect(parsed.executionArguments.input).toEqual({
      providerProductId: "provider-product-esc",
      overrides: {
        brand: "Hobbywing",
        model: "XRotor 60A 4-in-1",
        slug: "hobbywing-xrotor-60a-4in1",
        description: null,
        imageUrl: null,
        specifications: {
          esc_type: "4-in-1",
          motor_output_count: 4,
          continuous_current_amps: 60,
          burst_current_amps: 80,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "BLHeli_32",
          power_connector_type: "XT60",
          esc_weight_grams: 17.5,
        },
      },
      acknowledgedQualityWarnings: [
        {
          code: "missing-esc-title-signal",
          fingerprint: escFingerprint,
        },
      ],
    } satisfies PublishEscProviderProductInput);

    const preview = parseProviderProductComponentPublicationForm({
      category: "esc",
      providerProductId: "provider-product-esc",
      formData: validEscForm({
        intent: "preview",
        confirmPublication: "",
        firmware: "",
      }),
    });
    expect(preview.intent).toBe("preview");
    expect(preview.confirmed).toBe(false);
    expect(preview.executionArguments.input.overrides.specifications).not.toHaveProperty(
      "firmware",
    );
  });

  it.each([
    ["motor_output_count", "4.5"],
    ["min_battery_cells", "3.5"],
    ["continuous_current_amps", "Infinity"],
    ["burst_current_amps", "NaN"],
    ["burst_current_amps", "50"],
    ["max_battery_cells", "2"],
  ])("rejects invalid esc numeric field %s", (field, value) => {
    expect(() =>
      parseProviderProductComponentPublicationForm({
        category: "esc",
        providerProductId: "provider-product-esc",
        formData: validEscForm({ [field]: value }),
      }),
    ).toThrow(ProviderProductComponentPublicationFormError);
  });

  it.each(["note", "category", "publicationId", "price", "marketOffer"])(
    "rejects forbidden esc field %s",
    (field) => {
      expect(() =>
        parseProviderProductComponentPublicationForm({
          category: "esc",
          providerProductId: "provider-product-esc",
          formData: validEscForm({ [field]: "client-controlled" }),
        }),
      ).toThrow(ProviderProductComponentPublicationFormError);
    },
  );

  it("marks invalid publication confirmation false and rejects malformed acknowledgements", () => {
    const unconfirmed = parseProviderProductComponentPublicationForm({
      category: "esc",
      providerProductId: "provider-product-esc",
      formData: validEscForm({ confirmPublication: "yes" }),
    });
    expect(unconfirmed.confirmed).toBe(false);

    expect(() =>
      parseProviderProductComponentPublicationForm({
        category: "esc",
        providerProductId: "provider-product-esc",
        formData: validEscForm({
          qualityWarningAcknowledgement: "missing-esc-title-signal",
        }),
      }),
    ).toThrow(ProviderProductComponentPublicationFormError);
  });
});

describe("flight controller publication form parsing", () => {
  it("parses identity, 13 specifications, and preserves false booleans", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "flight-controller",
      providerProductId: " provider-product-fc ",
      formData: validFlightControllerForm(),
    });

    expect(parsed).toEqual({
      category: "flight-controller",
      intent: "publish",
      confirmed: true,
      executionArguments: {
        input: {
          providerProductId: "provider-product-fc",
          overrides: {
            brand: "SpeedyBee",
            model: "F405 V4",
            slug: "speedybee-f405-v4",
            description: null,
            imageUrl: null,
            specifications: {
              controller_type: "standalone",
              mcu: "F405",
              gyro: "BMI270",
              uart_count: 5,
              motor_output_count: 8,
              min_battery_cells: 3,
              max_battery_cells: 6,
              mount_pattern_mm: "30.5x30.5",
              firmware: "Betaflight",
              has_osd: false,
              blackbox_storage_mb: 16,
              has_barometer: false,
              fc_weight_grams: 8.2,
            },
          },
          acknowledgedQualityWarnings: [],
        },
      },
    });
  });

  it("allows partial read-only preview fields without confirmation", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "flight-controller",
      providerProductId: "provider-product-fc",
      formData: formData({ intent: "preview", mcu: "F405" }),
    });

    expect(parsed.intent).toBe("preview");
    expect(parsed.confirmed).toBe(false);
    expect(parsed.executionArguments.input.overrides.specifications).toEqual({
      mcu: "F405",
    });
  });

  it("parses only fingerprinted flight controller acknowledgements", () => {
    const acknowledgement = JSON.stringify({
      code: "classification-unknown",
      fingerprint: flightControllerFingerprint,
    });
    const parsed = parseProviderProductComponentPublicationForm({
      category: "flight-controller",
      providerProductId: "provider-product-fc",
      formData: validFlightControllerForm({
        qualityWarningAcknowledgement: [acknowledgement],
      }),
    });

    expect(
      parsed.executionArguments.input.acknowledgedQualityWarnings,
    ).toEqual([
      {
        code: "classification-unknown",
        fingerprint: flightControllerFingerprint,
      },
    ]);
  });

  it.each([
    ["uart_count", "1.5"],
    ["motor_output_count", "0"],
    ["min_battery_cells", "Infinity"],
    ["max_battery_cells", "3.2"],
    ["blackbox_storage_mb", "NaN"],
    ["fc_weight_grams", "0"],
    ["has_osd", "on"],
    ["has_barometer", "1"],
  ])("rejects invalid strict field %s", (field, value) => {
    expect(() =>
      parseProviderProductComponentPublicationForm({
        category: "flight-controller",
        providerProductId: "provider-product-fc",
        formData: validFlightControllerForm({ [field]: value }),
      }),
    ).toThrowError(
      expect.objectContaining({ code: "invalid-form-data" }),
    );
  });

  it("keeps the min/max relationship in canonical publish validation", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "flight-controller",
        providerProductId: "provider-product-fc",
        formData: validFlightControllerForm({
          min_battery_cells: "6",
          max_battery_cells: "4",
        }),
      }),
    );
    expect(error.code).toBe("invalid-form-data");
    expect(error.issues.map((issue) => issue.field)).toContain(
      "max_battery_cells",
    );
  });

  it.each([
    "category",
    "providerProductId",
    "publicationId",
    "publicComponentId",
    "status",
    "price",
    "market",
    "availability",
    "affiliateUrl",
    "note",
    "unknown",
  ])("rejects client-controlled field %s", (field) => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "flight-controller",
        providerProductId: "provider-product-fc",
        formData: validFlightControllerForm({ [field]: "forbidden" }),
      }),
    );
    expect(error.code).toBe("invalid-form-data");
    expect(error.issues).toContainEqual(
      expect.objectContaining({ field, code: "unsupported-field" }),
    );
  });

  it("rejects ambiguous duplicate values", () => {
    const data = validFlightControllerForm();
    data.append("mcu", "H743");

    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "flight-controller",
        providerProductId: "provider-product-fc",
        formData: data,
      }),
    );
    expect(error.issues).toContainEqual(
      expect.objectContaining({ field: "mcu", code: "duplicate-field" }),
    );
  });
});

describe("battery publication form parsing", () => {
  it("parses the exact seven battery specifications and common text fields", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "battery",
      providerProductId: "  provider-product-battery  ",
      formData: validBatteryForm({
        brand: "  Tattu ",
        chemistry: "  LiPo ",
        connector_type: " XT60 ",
      }),
    });

    expect(parsed.category).toBe("battery");
    expect(parsed.confirmed).toBe(true);
    expect(parsed.executionArguments.input.providerProductId).toBe(
      "provider-product-battery",
    );
    expect(parsed.executionArguments.input.overrides.brand).toBe("Tattu");
    expect(parsed.executionArguments.input.overrides.specifications).toEqual({
      chemistry: "LiPo",
      cell_count: 4,
      capacity_mah: 1300,
      continuous_discharge_c: 120,
      burst_discharge_c: 240,
      connector_type: "XT60",
      battery_weight_grams: 154.5,
    });
  });

  it("parses a partial battery preview without inventing absent values", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "battery",
      providerProductId: "provider-product-battery",
      formData: formData({
        intent: "preview",
        chemistry: "LiHV",
        description: "",
        imageUrl: "",
      }),
    });

    expect(parsed.intent).toBe("preview");
    expect(parsed.confirmed).toBe(false);
    expect(parsed.executionArguments.input.overrides).toEqual({
      description: null,
      imageUrl: null,
      specifications: { chemistry: "LiHV" },
    });
  });

  it("parses multiple fingerprinted battery acknowledgements", () => {
    const first = {
      code: "classification-unknown",
      fingerprint: batteryFingerprint,
    } as const;
    const second = {
      code: "missing-battery-title-signal",
      fingerprint: `battery-quality-v1:${"d".repeat(64)}`,
    } as const;
    const parsed = parseProviderProductComponentPublicationForm({
      category: "battery",
      providerProductId: "provider-product-battery",
      formData: validBatteryForm({
        qualityWarningAcknowledgement: [
          JSON.stringify(first),
          JSON.stringify(second),
        ],
      }),
    });

    expect(
      parsed.executionArguments.input.acknowledgedQualityWarnings,
    ).toEqual([first, second]);
  });

  it("rejects non-integer cells and non-finite numeric text", () => {
    for (const [field, value] of [
      ["cell_count", "4.5"],
      ["capacity_mah", "NaN"],
      ["continuous_discharge_c", "Infinity"],
      ["burst_discharge_c", "-1"],
      ["battery_weight_grams", "10g"],
    ] as const) {
      const error = captureFormError(() =>
        parseProviderProductComponentPublicationForm({
          category: "battery",
          providerProductId: "provider-product-battery",
          formData: validBatteryForm({ [field]: value }),
        }),
      );

      expect(error.code).toBe("invalid-form-data");
      expect(error.issues[0]?.field).toBe(field);
    }
  });

  it("rejects malformed, code-only, and unknown battery acknowledgements", () => {
    for (const acknowledgement of [
      "{bad",
      JSON.stringify({ code: "classification-unknown" }),
      JSON.stringify({
        code: "unknown-warning",
        fingerprint: batteryFingerprint,
      }),
    ]) {
      const error = captureFormError(() =>
        parseProviderProductComponentPublicationForm({
          category: "battery",
          providerProductId: "provider-product-battery",
          formData: validBatteryForm({
            qualityWarningAcknowledgement: acknowledgement,
          }),
        }),
      );

      expect(error.code).toBe("invalid-acknowledgement");
    }
  });

  it("rejects unknown and server-controlled battery form fields", () => {
    for (const field of [
      "price",
      "marketOffer",
      "affiliateUrl",
      "note",
      "category",
      "providerProductId",
    ]) {
      const error = captureFormError(() =>
        parseProviderProductComponentPublicationForm({
          category: "battery",
          providerProductId: "provider-product-battery",
          formData: validBatteryForm({ [field]: "client-controlled" }),
        }),
      );

      expect(error.code).toBe("invalid-form-data");
      expect(error.issues[0]?.field).toBe(field);
    }
  });

  it("requires all battery publication fields but not confirmation in preview", () => {
    const publishError = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "battery",
        providerProductId: "provider-product-battery",
        formData: validBatteryForm({ connector_type: "" }),
      }),
    );
    const unconfirmed = parseProviderProductComponentPublicationForm({
      category: "battery",
      providerProductId: "provider-product-battery",
      formData: validBatteryForm({ confirmPublication: "yes" }),
    });

    expect(publishError.code).toBe("invalid-form-data");
    expect(unconfirmed.confirmed).toBe(false);
  });
});

describe("provider product component publication common fields", () => {
  it("uses the server-provided provider product id", () => {
    const data = validFrameForm({ providerProductId: "client-product" });
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "  server-product  ",
      formData: data,
    });

    expect(parsed.executionArguments.input.providerProductId).toBe(
      "server-product",
    );
  });

  it("trims brand and model", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({
        brand: "  ImpulseRC ",
        model: " Apex 5  ",
      }),
    });

    expect(parsed.executionArguments.input.overrides.brand).toBe("ImpulseRC");
    expect(parsed.executionArguments.input.overrides.model).toBe("Apex 5");
  });

  it("trims a valid canonical slug without changing it", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "propeller",
      providerProductId: "provider-product-1",
      formData: validPropellerForm({ slug: "  hqprop-ethix-s5  " }),
    });
    const delegatedSlug = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm({ slug: "  T-Motor F60  " }),
    });

    expect(parsed.executionArguments.input.overrides.slug).toBe(
      "hqprop-ethix-s5",
    );
    expect(delegatedSlug.executionArguments.input.overrides.slug).toBe(
      "T-Motor F60",
    );
  });

  it("maps an empty description to null", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm({ description: "   " }),
    });

    expect(parsed.executionArguments.input.overrides.description).toBeNull();
  });

  it("maps an empty image URL to null", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({ imageUrl: "" }),
    });

    expect(parsed.executionArguments.input.overrides.imageUrl).toBeNull();
  });

  it("parses preview intent with partial overrides", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: formData({
        intent: "preview",
        brand: "T-Motor",
        description: "",
        imageUrl: "",
      }),
    });

    expect(parsed.intent).toBe("preview");
    expect(parsed.executionArguments.input.overrides).toMatchObject({
      brand: "T-Motor",
      description: null,
      imageUrl: null,
    });
  });

  it("parses publish intent", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "propeller",
      providerProductId: "provider-product-1",
      formData: validPropellerForm(),
    });
    const invalidIntentError = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "propeller",
        providerProductId: "provider-product-1",
        formData: validPropellerForm({ intent: "delete" }),
      }),
    );

    expect(parsed.intent).toBe("publish");
    expect(invalidIntentError.code).toBe("invalid-intent");
  });

  it("parses confirmation independently from intent", () => {
    const confirmed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm(),
    });
    const unconfirmed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({ confirmPublication: "yes" }),
    });

    expect(confirmed.confirmed).toBe(true);
    expect(unconfirmed.confirmed).toBe(false);
  });
});

describe("frame publication form parsing", () => {
  it("parses a valid frame form", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm(),
    });

    expect(parsed.category).toBe("frame");
    expect(parsed.executionArguments.input.overrides.brand).toBe("ImpulseRC");
  });

  it("produces exactly the seven public frame specifications", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm(),
    });
    const specifications =
      parsed.executionArguments.input.overrides.specifications;

    expect(Object.keys(specifications ?? {}).sort()).toEqual([
      "camera_widths_mm",
      "frame_format",
      "frame_weight_grams",
      "max_prop_size_inches",
      "motor_mount_patterns_mm",
      "stack_mount_patterns_mm",
      "wheelbase_mm",
    ]);
  });

  it("parses repeated motor and stack mount patterns", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm(),
    });

    expect(
      parsed.executionArguments.input.overrides.specifications
        ?.motor_mount_patterns_mm,
    ).toEqual(["16x16", "19x19"]);
    expect(
      parsed.executionArguments.input.overrides.specifications
        ?.stack_mount_patterns_mm,
    ).toEqual(["20x20", "30.5x30.5"]);
  });

  it("parses repeated camera widths as numbers", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm(),
    });

    expect(
      parsed.executionArguments.input.overrides.specifications
        ?.camera_widths_mm,
    ).toEqual([19, 20]);
  });

  it("parses frame weight as a decimal number", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({ frame_weight_grams: "118.5" }),
    });

    expect(
      parsed.executionArguments.input.overrides.specifications
        ?.frame_weight_grams,
    ).toBe(118.5);
  });

  it("trims and preserves an open frame format", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({ frame_format: "  long-range  " }),
    });

    expect(
      parsed.executionArguments.input.overrides.specifications?.frame_format,
    ).toBe("long-range");
  });

  it("parses frame acknowledgements as code and fingerprint objects", () => {
    const acknowledgement = JSON.stringify({
      code: "classification-unknown",
      fingerprint: frameFingerprint,
    });
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({
        qualityWarningAcknowledgement: acknowledgement,
      }),
    });

    expect(
      parsed.executionArguments.input.acknowledgedQualityWarnings,
    ).toEqual([
      {
        code: "classification-unknown",
        fingerprint: frameFingerprint,
      },
    ]);
  });

  it("rejects invalid frame numeric values", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "frame",
        providerProductId: "provider-product-1",
        formData: validFrameForm({ wheelbase_mm: "-225" }),
      }),
    );

    expect(error.code).toBe("invalid-form-data");
    expect(error.issues[0]?.field).toBe("wheelbase_mm");
  });

  it("rejects invalid frame list entries", () => {
    const data = validFrameForm();
    data.delete("motor_mount_patterns_mm");
    data.append(
      "motor_mount_patterns_mm",
      new Blob(["16x16"], { type: "text/plain" }),
      "pattern.txt",
    );
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "frame",
        providerProductId: "provider-product-1",
        formData: data,
      }),
    );

    expect(error.code).toBe("invalid-form-data");
    expect(error.issues[0]?.field).toContain("motor_mount_patterns_mm");
  });

  it("rejects missing required frame fields for publish", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "frame",
        providerProductId: "provider-product-1",
        formData: validFrameForm({ wheelbase_mm: "" }),
      }),
    );

    expect(error.code).toBe("invalid-form-data");
    expect(error.issues.some((issue) => issue.field === "wheelbase_mm")).toBe(
      true,
    );
  });

  it("accepts blank frame_weight_grams, camera_widths_mm and frame_format for publish (non communiqué)", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({
        frame_weight_grams: "",
        // The repeated-fields UI always keeps at least one row, so "no
        // values entered" arrives as a single blank entry, not [].
        camera_widths_mm: [""],
        frame_format: "",
      }),
    });

    expect(parsed.executionArguments.input.overrides.specifications).toMatchObject({
      frame_weight_grams: null,
      camera_widths_mm: null,
      frame_format: null,
    });
  });
});

describe("motor publication form parsing", () => {
  it("separates submitted values from explicit human confirmations", () => {
    const unconfirmed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm({
        brand: "iFlight",
        model: "XING2 2207 1750KV",
        slug: "iflight-xing2-2207-1750kv",
        structuredSourceRevision: "4",
        variantResolutionKey: "motor:2207:1750:6",
      }),
    });

    expect(unconfirmed.executionArguments.input.overrides).toMatchObject({
      brand: "iFlight",
      model: "XING2 2207 1750KV",
      slug: "iflight-xing2-2207-1750kv",
    });
    expect(unconfirmed.executionArguments.input.humanConfirmations).toEqual({
      identity: false,
      specifications: false,
      technicalReference: {
        structuredSourceRevision: 4,
        variantResolutionKey: "motor:2207:1750:6",
      },
    });
  });

  it("parses identity and technical confirmation independently", () => {
    const identityOnly = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm({ confirmIdentity: "on" }),
    });
    const specificationsOnly = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm({ confirmSpecifications: "on" }),
    });

    expect(identityOnly.executionArguments.input.humanConfirmations).toMatchObject({
      identity: true,
      specifications: false,
    });
    expect(
      specificationsOnly.executionArguments.input.humanConfirmations,
    ).toMatchObject({ identity: false, specifications: true });
  });

  it("parses a valid motor form", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm(),
    });

    expect(parsed.category).toBe("motor");
    expect(parsed.executionArguments.input.overrides.model).toBe("F60 Pro V");
  });

  it("produces the exact motor specifications", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm(),
    });

    expect(parsed.executionArguments.input.overrides.specifications).toEqual({
      stator_width_mm: 22,
      stator_height_mm: 7,
      kv: 1950,
      mount_pattern_mm: "16x16",
      propeller_mount_type: "M5",
      shaft_diameter_mm: 5,
      motor_weight_grams: 33.5,
      min_battery_cells: 4,
      max_battery_cells: 6,
    });
  });

  it("parses motor acknowledgements as code and fingerprint objects", () => {
    const acknowledgement = JSON.stringify({
      code: "classification-unknown",
      fingerprint: motorFingerprint,
    });
    const parsed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm({
        qualityWarningAcknowledgement: acknowledgement,
      }),
    });

    expect(
      parsed.executionArguments.input.acknowledgedQualityWarnings,
    ).toEqual([
      {
        code: "classification-unknown",
        fingerprint: motorFingerprint,
      },
    ]);
  });

  it("parses and trims the motor note", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "provider-product-1",
      formData: validMotorForm({ note: "  checked internally  " }),
    });

    expect(parsed.executionArguments.input.note).toBe("checked internally");
  });

  it("rejects malformed motor acknowledgement JSON", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "motor",
        providerProductId: "provider-product-1",
        formData: validMotorForm({
          qualityWarningAcknowledgement: "{bad",
        }),
      }),
    );

    expect(error.code).toBe("invalid-acknowledgement");
  });

  it("rejects invalid motor fingerprints", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "motor",
        providerProductId: "provider-product-1",
        formData: validMotorForm({
          qualityWarningAcknowledgement: JSON.stringify({
            code: "classification-unknown",
            fingerprint: "motor-quality-v1:short",
          }),
        }),
      }),
    );

    expect(error.code).toBe("invalid-acknowledgement");
  });

  it("rejects invalid motor numeric text", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "motor",
        providerProductId: "provider-product-1",
        formData: validMotorForm({ kv: "1950KV" }),
      }),
    );

    expect(error.code).toBe("invalid-form-data");
    expect(error.issues[0]?.field).toBe("kv");
  });

  it("rejects missing required motor fields for publish", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "motor",
        providerProductId: "provider-product-1",
        formData: validMotorForm({ mount_pattern_mm: "" }),
      }),
    );
    const invalidRuntimeType = validMotorForm();
    invalidRuntimeType.set(
      "mount_pattern_mm",
      new Blob(["16x16"], { type: "text/plain" }),
      "mount-pattern.txt",
    );
    const runtimeTypeError = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "motor",
        providerProductId: "provider-product-1",
        formData: invalidRuntimeType,
      }),
    );

    expect(error.issues.some((issue) => issue.field === "mount_pattern_mm")).toBe(
      true,
    );
    expect(runtimeTypeError.issues[0]?.field).toBe("mount_pattern_mm");
  });
});

describe("propeller publication form parsing", () => {
  it("parses a valid propeller form", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "propeller",
      providerProductId: "provider-product-1",
      formData: validPropellerForm(),
    });

    expect(parsed.category).toBe("propeller");
    expect(parsed.executionArguments.input.overrides.brand).toBe("HQProp");
  });

  it("produces the exact propeller specifications", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "propeller",
      providerProductId: "provider-product-1",
      formData: validPropellerForm(),
    });

    expect(parsed.executionArguments.input.overrides.specifications).toEqual({
      diameter_inches: 5,
      pitch_inches: 3.1,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6.5,
      propeller_weight_grams: 4.2,
      material: "polycarbonate",
      mount_type: "standard",
    });
  });

  it("parses propeller acknowledgement codes without flattening other contracts", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "propeller",
      providerProductId: "provider-product-1",
      formData: validPropellerForm({
        qualityWarningAcknowledgement: "missing-propeller-title-signal",
      }),
    });

    expect(
      parsed.executionArguments.input.acknowledgedQualityWarningCodes,
    ).toEqual(["missing-propeller-title-signal"]);
  });

  it("preserves duplicate propeller acknowledgement codes historically", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "propeller",
      providerProductId: "provider-product-1",
      formData: validPropellerForm({
        qualityWarningAcknowledgement: [
          "missing-propeller-title-signal",
          "missing-propeller-title-signal",
        ],
      }),
    });

    expect(
      parsed.executionArguments.input.acknowledgedQualityWarningCodes,
    ).toEqual([
      "missing-propeller-title-signal",
      "missing-propeller-title-signal",
    ]);
  });

  it("rejects invalid propeller numeric values", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "propeller",
        providerProductId: "provider-product-1",
        formData: validPropellerForm({ blade_count: "3.5" }),
      }),
    );

    expect(error.code).toBe("invalid-form-data");
    expect(error.issues[0]?.field).toBe("blade_count");
  });

  it("rejects missing required propeller fields for publish", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "propeller",
        providerProductId: "provider-product-1",
        formData: validPropellerForm({ material: "" }),
      }),
    );
    const invalidRuntimeType = validPropellerForm();
    invalidRuntimeType.set(
      "material",
      new Blob(["polycarbonate"], { type: "text/plain" }),
      "material.txt",
    );
    const runtimeTypeError = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "propeller",
        providerProductId: "provider-product-1",
        formData: invalidRuntimeType,
      }),
    );

    expect(error.issues.some((issue) => issue.field === "material")).toBe(true);
    expect(runtimeTypeError.issues[0]?.field).toBe("material");
  });
});

describe("provider product component publication form security and errors", () => {
  it("ignores a client-controlled category field", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "frame",
      providerProductId: "provider-product-1",
      formData: validFrameForm({ category: "motor" }),
    });

    expect(parsed.category).toBe("frame");
  });

  it("ignores a client-controlled provider product id field", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "motor",
      providerProductId: "server-product",
      formData: validMotorForm({
        providerProductId: "client-product",
      }),
    });

    expect(parsed.executionArguments.input.providerProductId).toBe(
      "server-product",
    );
  });

  it("ignores all server-only fields", () => {
    const parsed = parseProviderProductComponentPublicationForm({
      category: "propeller",
      providerProductId: "provider-product-1",
      formData: validPropellerForm({
        repository: "client-repository",
        clock: "2030-01-01",
        expectedCategory: "motor",
        publicationStatus: "published",
        publicComponentId: "component-1",
        publicationId: "publication-1",
        catalogStatus: "withdrawn",
        withdrawnAt: "2030-01-01",
      }),
    });

    expect(parsed.executionArguments).toEqual({
      input: parsed.executionArguments.input,
    });
    expect(parsed.executionArguments.input.overrides).not.toHaveProperty(
      "expectedCategory",
    );
  });

  it("rejects arbitrary runtime categories before form parsing", () => {
    const data = formData({ intent: "publish" });

    expect(
      captureFormError(() =>
        parseRuntime({
          category: "not-a-category",
          providerProductId: "provider-product-1",
          formData: data,
        }),
      ).code,
    ).toBe("invalid-category");
  });

  it("uses nominal errors and rejects name-code spoofing", () => {
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "frame",
        providerProductId: " ",
        formData: validFrameForm(),
      }),
    );
    const spoof = Object.assign(
      new Error("spoof"),
      {
        name: "ProviderProductComponentPublicationFormError",
        code: "invalid-provider-product-id",
      },
    );

    expect(error).toBeInstanceOf(
      ProviderProductComponentPublicationFormError,
    );
    expect(error).toBeInstanceOf(ComponentPublicationDomainError);
    expect(spoof).not.toBeInstanceOf(
      ProviderProductComponentPublicationFormError,
    );
  });

  it("never includes untrusted payloads in safe issues", () => {
    const secret = "postgres://user:secret@remote.example/db";
    const error = captureFormError(() =>
      parseProviderProductComponentPublicationForm({
        category: "frame",
        providerProductId: "provider-product-1",
        formData: validFrameForm({ imageUrl: secret }),
      }),
    );
    const serialized = JSON.stringify(error);

    expect(serialized).not.toContain(secret);
    expect(serialized).not.toContain("remote.example");
    expect(error.issues).toEqual([
      {
        field: "imageUrl",
        code: "custom",
        message: "Valeur de formulaire invalide.",
      },
    ]);
  });
});
