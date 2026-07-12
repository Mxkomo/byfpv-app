import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  BatterySpecificationsSchema,
  parseBatterySpecifications,
  safeParseBatterySpecifications,
  type BatterySpecifications,
} from "./battery-specifications";

const demoBatterySpecifications = [
  {
    chemistry: "LiPo",
    cell_count: 2,
    capacity_mah: 850,
    continuous_discharge_c: 75,
    burst_discharge_c: 150,
    connector_type: "XT30",
    battery_weight_grams: 48,
  },
  {
    chemistry: "LiPo",
    cell_count: 3,
    capacity_mah: 1100,
    continuous_discharge_c: 80,
    burst_discharge_c: 160,
    connector_type: "XT30",
    battery_weight_grams: 95,
  },
  {
    chemistry: "LiPo",
    cell_count: 4,
    capacity_mah: 850,
    continuous_discharge_c: 95,
    burst_discharge_c: 190,
    connector_type: "XT30",
    battery_weight_grams: 102,
  },
  {
    chemistry: "LiPo",
    cell_count: 4,
    capacity_mah: 1500,
    continuous_discharge_c: 100,
    burst_discharge_c: 200,
    connector_type: "XT60",
    battery_weight_grams: 185,
  },
  {
    chemistry: "LiPo",
    cell_count: 5,
    capacity_mah: 1300,
    continuous_discharge_c: 100,
    burst_discharge_c: 200,
    connector_type: "XT60",
    battery_weight_grams: 205,
  },
  {
    chemistry: "LiPo",
    cell_count: 6,
    capacity_mah: 1300,
    continuous_discharge_c: 120,
    burst_discharge_c: 240,
    connector_type: "XT60",
    battery_weight_grams: 225,
  },
] satisfies BatterySpecifications[];

const validBatterySpecifications = demoBatterySpecifications[0];

describe("BatterySpecificationsSchema", () => {
  it("accepte un objet valide", () => {
    expect(
      BatterySpecificationsSchema.safeParse(validBatterySpecifications).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente", () => {
    const withoutChemistry = {
      cell_count: validBatterySpecifications.cell_count,
      capacity_mah: validBatterySpecifications.capacity_mah,
      continuous_discharge_c:
        validBatterySpecifications.continuous_discharge_c,
      burst_discharge_c: validBatterySpecifications.burst_discharge_c,
      connector_type: validBatterySpecifications.connector_type,
      battery_weight_grams: validBatterySpecifications.battery_weight_grams,
    };

    expect(safeParseBatterySpecifications(withoutChemistry).success).toBe(
      false,
    );
  });

  it("refuse chemistry vide après trim", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      chemistry: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse cell_count égal à zéro", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      cell_count: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse cell_count décimal", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      cell_count: 2.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse capacity_mah égal à zéro", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      capacity_mah: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse capacity_mah décimal", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      capacity_mah: 850.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse continuous_discharge_c égal à zéro", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      continuous_discharge_c: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse burst_discharge_c négatif", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      burst_discharge_c: -150,
    });

    expect(result.success).toBe(false);
  });

  it("refuse burst_discharge_c inférieur à continuous_discharge_c", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      continuous_discharge_c: 100,
      burst_discharge_c: 90,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["burst_discharge_c"]);
    }
  });

  it("accepte burst_discharge_c égal à continuous_discharge_c", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      continuous_discharge_c: 100,
      burst_discharge_c: 100,
    });

    expect(result.success).toBe(true);
  });

  it("refuse connector_type vide après trim", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      connector_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse battery_weight_grams égal à zéro", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      battery_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseBatterySpecifications({
      ...validBatterySpecifications,
      nominal_voltage_v: 7.4,
    });

    expect(result.success).toBe(false);
  });

  it("parseBatterySpecifications retourne les données typées", () => {
    const parsed = parseBatterySpecifications(validBatterySpecifications);

    expect(parsed.chemistry).toBe("LiPo");
    expect(parsed.cell_count).toBe(2);
  });

  it("parseBatterySpecifications lève une ZodError sur un objet invalide", () => {
    expect(() =>
      parseBatterySpecifications({
        ...validBatterySpecifications,
        capacity_mah: 0,
      }),
    ).toThrow(ZodError);
  });

  it("valide les six fixtures alignées avec le seed SQL", () => {
    for (const specifications of demoBatterySpecifications) {
      expect(
        BatterySpecificationsSchema.safeParse(specifications).success,
      ).toBe(true);
    }
  });
});
