import { describe, expect, it } from "vitest";
import {
  parseProviderProductFcEscStackPublicationActionInput,
  ProviderProductFcEscStackPublicationActionInputError,
} from "./provider-product-fc-esc-stack-publication-action-input";

const values = {
  providerProductId: "provider-product-stack",
  bundleType: "fc-esc-stack",
  integrationMode: "two-board-stack",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: "Stack locale",
  imageUrl: "https://byfpv-review-fixtures.invalid/stack",
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: "14",
  totalWeightGrams: "25",
  fcControllerType: "F7",
  fcMcu: "STM32F722",
  fcGyro: "ICM42688P",
  fcUartCount: "6",
  fcMotorOutputCount: "8",
  fcMinBatteryCells: "3",
  fcMaxBatteryCells: "6",
  fcMountPatternMm: "30.5x30.5",
  fcFirmware: "Betaflight",
  fcHasOsd: "true",
  fcBlackboxStorageMb: "16",
  fcHasBarometer: "true",
  fcWeightGrams: "8",
  escType: "4-in-1",
  escMotorOutputCount: "4",
  escContinuousCurrentAmps: "55",
  escBurstCurrentAmps: "65",
  escMinBatteryCells: "3",
  escMaxBatteryCells: "6",
  escMountPatternMm: "30.5x30.5",
  escFirmware: "AM32",
  escPowerConnectorType: "XT60",
  escWeightGrams: "16",
} as const;

function form(overrides: Record<string, string | null> = {}) {
  const result = new FormData();

  for (const [key, value] of Object.entries({ ...values, ...overrides })) {
    if (value !== null) result.set(key, value);
  }
  return result;
}

function expectInvalid(input: FormData, field: string) {
  try {
    parseProviderProductFcEscStackPublicationActionInput(input);
  } catch (error) {
    expect(error).toBeInstanceOf(
      ProviderProductFcEscStackPublicationActionInputError,
    );
    expect(
      (
        error as ProviderProductFcEscStackPublicationActionInputError
      ).issues.map((issue) => issue.field),
    ).toContain(field);
    return;
  }
  throw new Error("Expected invalid stack source input.");
}

describe("FC ESC stack structured source FormData contract", () => {
  it("maps every complete technical field to the strict draft", () => {
    const parsed =
      parseProviderProductFcEscStackPublicationActionInput(form());

    expect(parsed).toMatchObject({
      providerProductId: "provider-product-stack",
      bundleType: "fc-esc-stack",
      totalWeightGrams: 25,
      items: [
        {
          role: "flight-controller",
          specifications: {
            mcu: "STM32F722",
            uart_count: 6,
            has_osd: true,
            has_barometer: true,
            fc_weight_grams: 8,
          },
        },
        {
          role: "esc",
          specifications: {
            continuous_current_amps: 55,
            burst_current_amps: 65,
            esc_weight_grams: 16,
          },
        },
      ],
    });
  });

  it("normalizes French decimal commas without losing precision", () => {
    const parsed = parseProviderProductFcEscStackPublicationActionInput(
      form({
        stackHeightMm: "14,5",
        totalWeightGrams: "25,4",
        fcWeightGrams: "8,2",
        escContinuousCurrentAmps: "55,5",
        escWeightGrams: "16,1",
      }),
    );

    expect(parsed).toMatchObject({
      stackHeightMm: 14.5,
      totalWeightGrams: 25.4,
      items: [
        { specifications: { fc_weight_grams: 8.2 } },
        {
          specifications: {
            continuous_current_amps: 55.5,
            esc_weight_grams: 16.1,
          },
        },
      ],
    });
  });

  it("normalizes blank optional values to null", () => {
    expect(
      parseProviderProductFcEscStackPublicationActionInput(
        form({ description: "  ", imageUrl: "", stackHeightMm: "" }),
      ),
    ).toMatchObject({
      description: null,
      imageUrl: null,
      stackHeightMm: null,
    });
  });

  it.each([
    ["totalWeightGrams", "12abc"],
    ["totalWeightGrams", "1.2.3"],
    ["fcWeightGrams", "NaN"],
    ["escWeightGrams", "Infinity"],
    ["escBurstCurrentAmps", "10,2,3"],
  ])("rejects malformed decimal %s=%s", (field, value) => {
    expectInvalid(form({ [field]: value }), field);
  });

  it.each([
    ["fcUartCount", "6.5"],
    ["fcMotorOutputCount", "8,5"],
    ["escMotorOutputCount", "4.1"],
    ["fcBlackboxStorageMb", "16,2"],
  ])("rejects non-integer field %s=%s", (field, value) => {
    expectInvalid(form({ [field]: value }), field);
  });

  it.each([
    ["fcHasOsd", "yes"],
    ["fcHasBarometer", ""],
  ])("keeps tri-state booleans explicit for %s", (field, value) => {
    expectInvalid(form({ [field]: value }), field);
  });

  it.each([
    ["providerProductId", ""],
    ["brand", "  "],
    ["fcMcu", ""],
    ["escFirmware", ""],
  ])("rejects missing required text %s", (field, value) => {
    expectInvalid(form({ [field]: value }), field);
  });

  it("rejects unsupported fields", () => {
    const input = form();
    input.set("fcMcuForged", "STM32H7");

    expectInvalid(input, "fcMcuForged");
  });

  it("rejects duplicate fields", () => {
    const input = form();
    input.append("fcMcu", "STM32H7");

    expectInvalid(input, "fcMcu");
  });

  it("accepts React server action transport metadata only", () => {
    const input = form();
    input.set("$ACTION_ID", "transport");

    expect(
      parseProviderProductFcEscStackPublicationActionInput(input),
    ).toMatchObject({ providerProductId: "provider-product-stack" });
  });

  it("does not mutate submitted FormData", () => {
    const input = form({ totalWeightGrams: "25,5" });
    const before = [...input.entries()];

    parseProviderProductFcEscStackPublicationActionInput(input);

    expect([...input.entries()]).toEqual(before);
  });
});

describe("champs d'une carte AIO de whoop", () => {
  it("ajoute récepteur et VTX intégrés quand le protocole et le système vidéo sont remplis", () => {
    const parsed = parseProviderProductFcEscStackPublicationActionInput(
      form({
        integrationMode: "aio",
        fcBatteryConnector: "BT2.0",
        rxRadioProtocol: "ELRS",
        rxFrequencyBand: "2.4 GHz",
        rxTelemetrySupported: "true",
        rxAntennaCount: "",
        vtxVideoSystem: "Analog",
        vtxFrequencyBand: "5.8 GHz",
        vtxMaxOutputPowerMw: "400",
        vtxAntennaConnector: "",
        vtxIncludesAntenna: "true",
      }),
    );

    expect(parsed.items.map((item) => item.role)).toEqual([
      "flight-controller",
      "esc",
      "radio-receiver",
      "video-transmitter",
    ]);
    expect(parsed.items[0]?.specifications).toMatchObject({ battery_connector: "BT2.0" });
    expect(parsed.items[2]?.specifications).toEqual({
      radio_protocol: "ELRS",
      frequency_band: "2.4 GHz",
      telemetry_supported: true,
      antenna_count: null,
    });
    expect(parsed.items[3]?.specifications).toMatchObject({ antenna_connector: null, includes_antenna: true });
  });

  it("garde deux éléments quand les champs AIO sont vides, et accepte un ESC sans rafale", () => {
    const parsed = parseProviderProductFcEscStackPublicationActionInput(
      form({ rxRadioProtocol: "", vtxVideoSystem: "", escBurstCurrentAmps: "", fcBatteryConnector: "" }),
    );
    expect(parsed.items.map((item) => item.role)).toEqual(["flight-controller", "esc"]);
    expect(parsed.items[1]?.specifications).toMatchObject({ burst_current_amps: null });
  });
});
