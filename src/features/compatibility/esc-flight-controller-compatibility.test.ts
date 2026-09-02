import { describe, expect, it } from "vitest";
import type { EscSpecifications } from "@/features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import {
  ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES,
  checkEscFlightControllerCompatibility,
} from "./esc-flight-controller-compatibility";

const createEscSpecifications = (
  overrides: Partial<EscSpecifications> = {},
): EscSpecifications => ({
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 45,
  burst_current_amps: 55,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "20x20",
  firmware: "AM32",
  power_connector_type: "XT60",
  esc_weight_grams: 14,
  ...overrides,
});

const createFlightControllerSpecifications = (
  overrides: Partial<FlightControllerSpecifications> = {},
): FlightControllerSpecifications => ({
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "MPU6000",
  uart_count: 5,
  motor_output_count: 4,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "20x20",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: false,
  fc_weight_grams: 6.5,
  ...overrides,
});

describe("checkEscFlightControllerCompatibility", () => {
  it("accepte un même montage et le même nombre de sorties", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "20x20", motor_output_count: 4 }),
      createFlightControllerSpecifications({
        mount_pattern_mm: "20x20",
        motor_output_count: 4,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte un même montage avec davantage de sorties FC", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "20x20", motor_output_count: 4 }),
      createFlightControllerSpecifications({
        mount_pattern_mm: "20x20",
        motor_output_count: 8,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("refuse un montage différent uniquement", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30.5x30.5", motor_output_count: 4 }),
      createFlightControllerSpecifications({
        mount_pattern_mm: "20x20",
        motor_output_count: 4,
      }),
    );

    expect(result.compatible).toBe(false);
    expect(result.mountPatternMatches).toBe(false);
    expect(result.motorOutputCountFits).toBe(true);
  });

  it("refuse des sorties FC insuffisantes uniquement", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "20x20", motor_output_count: 8 }),
      createFlightControllerSpecifications({
        mount_pattern_mm: "20x20",
        motor_output_count: 4,
      }),
    );

    expect(result.compatible).toBe(false);
    expect(result.mountPatternMatches).toBe(true);
    expect(result.motorOutputCountFits).toBe(false);
  });

  it("refuse un montage différent et des sorties insuffisantes", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30.5x30.5", motor_output_count: 8 }),
      createFlightControllerSpecifications({
        mount_pattern_mm: "20x20",
        motor_output_count: 4,
      }),
    );

    expect(result.compatible).toBe(false);
    expect(result.mountPatternMatches).toBe(false);
    expect(result.motorOutputCountFits).toBe(false);
  });

  it("retourne le code compatible attendu", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications(),
      createFlightControllerSpecifications(),
    );

    expect(result.code).toBe(
      ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.compatible,
    );
  });

  it("retourne le code de montage incorrect attendu", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30.5x30.5" }),
      createFlightControllerSpecifications({ mount_pattern_mm: "20x20" }),
    );

    expect(result.code).toBe(
      ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.mountPatternMismatch,
    );
  });

  it("retourne le code de sorties insuffisantes attendu", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ motor_output_count: 8 }),
      createFlightControllerSpecifications({ motor_output_count: 4 }),
    );

    expect(result.code).toBe(
      ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.insufficientMotorOutputs,
    );
  });

  it("retourne le code combiné attendu", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30.5x30.5", motor_output_count: 8 }),
      createFlightControllerSpecifications({
        mount_pattern_mm: "20x20",
        motor_output_count: 4,
      }),
    );

    expect(result.code).toBe(
      ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES
        .mountPatternAndMotorOutputCountMismatch,
    );
  });

  it("retourne le motif ESC", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30.5x30.5" }),
      createFlightControllerSpecifications(),
    );

    expect(result.escMountPatternMm).toBe("30.5x30.5");
  });

  it("retourne le motif FC", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications(),
      createFlightControllerSpecifications({ mount_pattern_mm: "20x20" }),
    );

    expect(result.flightControllerMountPatternMm).toBe("20x20");
  });

  it("retourne les sorties ESC", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ motor_output_count: 8 }),
      createFlightControllerSpecifications({ motor_output_count: 8 }),
    );

    expect(result.escMotorOutputCount).toBe(8);
  });

  it("retourne les sorties FC", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications(),
      createFlightControllerSpecifications({ motor_output_count: 8 }),
    );

    expect(result.flightControllerMotorOutputCount).toBe(8);
  });

  it("inclut le montage et les sorties dans le message compatible", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "20x20", motor_output_count: 4 }),
      createFlightControllerSpecifications({
        mount_pattern_mm: "20x20",
        motor_output_count: 8,
      }),
    );

    expect(result.message).toContain("20x20 mm");
    expect(result.message).toContain("4 sorties moteur");
    expect(result.message).toContain("8 sorties moteur");
    expect(result.message).toContain("compatible");
  });

  it("décrit le montage incompatible", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30.5x30.5" }),
      createFlightControllerSpecifications({ mount_pattern_mm: "20x20" }),
    );

    expect(result.message).toContain("30.5x30.5 mm");
    expect(result.message).toContain("20x20 mm");
    expect(result.message).toContain("ne correspond pas");
  });

  it("décrit les sorties insuffisantes", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ motor_output_count: 8 }),
      createFlightControllerSpecifications({ motor_output_count: 4 }),
    );

    expect(result.message).toContain("4 sorties moteur");
    expect(result.message).toContain("8 sorties moteur");
    expect(result.message).toContain("demande");
  });

  it("ignore le courant ESC", () => {
    const flightController = createFlightControllerSpecifications();
    const baseResult = checkEscFlightControllerCompatibility(
      createEscSpecifications({
        continuous_current_amps: 35,
        burst_current_amps: 45,
      }),
      flightController,
    );
    const changedResult = checkEscFlightControllerCompatibility(
      createEscSpecifications({
        continuous_current_amps: 65,
        burst_current_amps: 80,
      }),
      flightController,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le nombre d'UART FC", () => {
    const esc = createEscSpecifications();
    const baseResult = checkEscFlightControllerCompatibility(
      esc,
      createFlightControllerSpecifications({ uart_count: 3 }),
    );
    const changedResult = checkEscFlightControllerCompatibility(
      esc,
      createFlightControllerSpecifications({ uart_count: 8 }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications de l'ESC", () => {
    const esc = createEscSpecifications();
    const initialEsc = structuredClone(esc);

    checkEscFlightControllerCompatibility(
      esc,
      createFlightControllerSpecifications(),
    );

    expect(esc).toEqual(initialEsc);
  });

  it("accepte 30x30 et 30.5x30.5 comme le même montage (notations équivalentes)", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30x30" }),
      createFlightControllerSpecifications({ mount_pattern_mm: "30.5x30.5" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.mountPatternMatches).toBe(true);
  });

  it("accepte 20x20 et 20.5x20.5 comme le même montage", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "20.5x20.5" }),
      createFlightControllerSpecifications({ mount_pattern_mm: "20x20" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.mountPatternMatches).toBe(true);
  });

  it("accepte 16x16 et 16.5x16.5 comme le même montage", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "16x16" }),
      createFlightControllerSpecifications({ mount_pattern_mm: "16.5x16.5" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.mountPatternMatches).toBe(true);
  });

  it("accepte une annotation de précision de vis après les dimensions (30.5x30.5mm (M3))", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "30.5x30.5mm (M3)" }),
      createFlightControllerSpecifications({ mount_pattern_mm: "30x30" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.mountPatternMatches).toBe(true);
  });

  it("continue de refuser deux montages réellement différents malgré la normalisation", () => {
    const result = checkEscFlightControllerCompatibility(
      createEscSpecifications({ mount_pattern_mm: "20x20" }),
      createFlightControllerSpecifications({ mount_pattern_mm: "30.5x30.5" }),
    );

    expect(result.compatible).toBe(false);
    expect(result.mountPatternMatches).toBe(false);
  });

  it("ne modifie pas les spécifications du FC", () => {
    const flightController = createFlightControllerSpecifications();
    const initialFlightController = structuredClone(flightController);

    checkEscFlightControllerCompatibility(
      createEscSpecifications(),
      flightController,
    );

    expect(flightController).toEqual(initialFlightController);
  });
});
