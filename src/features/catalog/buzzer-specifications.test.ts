import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  BuzzerSpecificationsSchema,
  parseBuzzerSpecifications,
  safeParseBuzzerSpecifications,
  type BuzzerSpecifications,
} from "./buzzer-specifications";

const demoBuzzerSpecifications = [
  {
    buzzer_type: "Autonomous lost model buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 2,
    max_battery_cells: 4,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 20,
    backup_runtime_minutes: 20,
    sound_level_db: 85,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: true,
    mounting_style: "Adhesive pad",
    buzzer_weight_grams: 2.5,
  },
  {
    buzzer_type: "Autonomous lost model buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 2,
    max_battery_cells: 6,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 30,
    backup_runtime_minutes: 30,
    sound_level_db: 90,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: true,
    mounting_style: "Adhesive pad",
    buzzer_weight_grams: 4,
  },
  {
    buzzer_type: "Autonomous lost model buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 3,
    max_battery_cells: 6,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 50,
    backup_runtime_minutes: 60,
    sound_level_db: 100,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: true,
    mounting_style: "Zip tie",
    buzzer_weight_grams: 7,
  },
  {
    buzzer_type: "Long range autonomous buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 4,
    max_battery_cells: 8,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 80,
    backup_runtime_minutes: 120,
    sound_level_db: 110,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: true,
    mounting_style: "Screw mount",
    buzzer_weight_grams: 10,
  },
  {
    buzzer_type: "Lightweight autonomous buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 1,
    max_battery_cells: 2,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 15,
    backup_runtime_minutes: 15,
    sound_level_db: 80,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: false,
    mounting_style: "Adhesive pad",
    buzzer_weight_grams: 1.8,
  },
  {
    buzzer_type: "Dual alarm autonomous buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 2,
    max_battery_cells: 8,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 60,
    backup_runtime_minutes: 90,
    sound_level_db: 105,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: true,
    mounting_style: "Zip tie",
    buzzer_weight_grams: 8.5,
  },
] satisfies BuzzerSpecifications[];

const validBuzzerSpecifications = demoBuzzerSpecifications[0];

describe("BuzzerSpecificationsSchema", () => {
  it("accepte un objet valide avec safeParseBuzzerSpecifications", () => {
    expect(
      safeParseBuzzerSpecifications(validBuzzerSpecifications).success,
    ).toBe(true);
  });

  it("refuse une propriété obligatoire absente avec un échec structuré", () => {
    const withoutBuzzerType = {
      power_source: validBuzzerSpecifications.power_source,
      min_battery_cells: validBuzzerSpecifications.min_battery_cells,
      max_battery_cells: validBuzzerSpecifications.max_battery_cells,
      control_interface: validBuzzerSpecifications.control_interface,
      self_powered: validBuzzerSpecifications.self_powered,
      backup_battery_capacity_mah:
        validBuzzerSpecifications.backup_battery_capacity_mah,
      backup_runtime_minutes:
        validBuzzerSpecifications.backup_runtime_minutes,
      sound_level_db: validBuzzerSpecifications.sound_level_db,
      lost_model_alarm_supported:
        validBuzzerSpecifications.lost_model_alarm_supported,
      low_voltage_alarm_supported:
        validBuzzerSpecifications.low_voltage_alarm_supported,
      mounting_style: validBuzzerSpecifications.mounting_style,
      buzzer_weight_grams: validBuzzerSpecifications.buzzer_weight_grams,
    };

    const result = safeParseBuzzerSpecifications(withoutBuzzerType);

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error).toBeInstanceOf(ZodError);
    }
  });

  it("refuse buzzer_type vide après trim", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      buzzer_type: "   ",
    });

    expect(result.success).toBe(false);
  });

  it("refuse power_source vide", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      power_source: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_battery_cells égal à zéro", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      min_battery_cells: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse min_battery_cells non entier", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      min_battery_cells: 1.5,
    });

    expect(result.success).toBe(false);
  });

  it("refuse max_battery_cells égal à zéro", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      max_battery_cells: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse un maximum inférieur au minimum", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      min_battery_cells: 6,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(false);
  });

  it("associe l'erreur de plage au chemin max_battery_cells", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      min_battery_cells: 6,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["max_battery_cells"]);
    }
  });

  it("accepte un maximum égal au minimum", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      min_battery_cells: 4,
      max_battery_cells: 4,
    });

    expect(result.success).toBe(true);
  });

  it("refuse control_interface vide", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      control_interface: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse self_powered non booléen", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      self_powered: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse backup_battery_capacity_mah égal à zéro", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      backup_battery_capacity_mah: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse backup_runtime_minutes égal à zéro", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      backup_runtime_minutes: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse sound_level_db égal à zéro", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      sound_level_db: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse lost_model_alarm_supported non booléen", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      lost_model_alarm_supported: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse low_voltage_alarm_supported non booléen", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      low_voltage_alarm_supported: "true",
    });

    expect(result.success).toBe(false);
  });

  it("refuse mounting_style vide", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      mounting_style: "",
    });

    expect(result.success).toBe(false);
  });

  it("refuse buzzer_weight_grams égal à zéro", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      buzzer_weight_grams: 0,
    });

    expect(result.success).toBe(false);
  });

  it("refuse une propriété supplémentaire", () => {
    const result = safeParseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      calculated_compatibility: true,
    });

    expect(result.success).toBe(false);
  });

  it("parseBuzzerSpecifications retourne les données typées", () => {
    const parsed = parseBuzzerSpecifications(validBuzzerSpecifications);

    expect(parsed.buzzer_type).toBe("Autonomous lost model buzzer");
    expect(parsed.control_interface).toBe("Flight controller buzzer pad");
  });

  it("parseBuzzerSpecifications lève une ZodError", () => {
    expect(() =>
      parseBuzzerSpecifications({
        ...validBuzzerSpecifications,
        mounting_style: "",
      }),
    ).toThrow(ZodError);
  });

  it("retourne les chaînes après trim", () => {
    const parsed = parseBuzzerSpecifications({
      ...validBuzzerSpecifications,
      buzzer_type: " Autonomous lost model buzzer ",
      power_source: " Main battery with backup cell ",
      control_interface: " Flight controller buzzer pad ",
      mounting_style: " Adhesive pad ",
    });

    expect(parsed.buzzer_type).toBe("Autonomous lost model buzzer");
    expect(parsed.power_source).toBe("Main battery with backup cell");
    expect(parsed.control_interface).toBe("Flight controller buzzer pad");
    expect(parsed.mounting_style).toBe("Adhesive pad");
  });

  it("valide les six fixtures alignées avec le seed SQL et treize propriétés", () => {
    for (const specifications of demoBuzzerSpecifications) {
      expect(Object.keys(specifications)).toHaveLength(13);
      expect(
        BuzzerSpecificationsSchema.safeParse(specifications).success,
      ).toBe(true);
    }
  });
});
