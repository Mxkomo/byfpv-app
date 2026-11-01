import { describe, expect, it } from "vitest";
import {
  areBatteryConnectorsCompatible,
  canonicalizeBatteryConnector,
} from "./battery-connector";
import { checkBatteryConnectorCompatibility } from "./battery-connector-compatibility";
import { checkFrameBoardMountCompatibility } from "./frame-board-mount-compatibility";
import { checkFrameDuctPropellerCompatibility } from "./frame-duct-propeller-compatibility";
import { checkFrameMotorCompatibility } from "./frame-motor-compatibility";
import { checkMotorShaftPropellerCompatibility } from "./motor-shaft-propeller-compatibility";
import {
  areMountPatternsEquivalent,
  normalizeThreeScrewMountPattern,
} from "./normalize-mount-pattern";

describe("équivalences de montage", () => {
  it("lit les notations de la fixation moteur 3 vis sous une forme canonique", () => {
    for (const notation of ["3-M1.4-6.6mm", "3xM1.4@6.6", "3 x M1.4 6.6 mm", "3×M1.4-6.6"]) {
      expect(normalizeThreeScrewMountPattern(notation)).toBe("3xm1.4@6.6");
    }
    expect(normalizeThreeScrewMountPattern("16x16")).toBeNull();
    expect(areMountPatternsEquivalent("3-M1.4-6.6mm", "3xM1.4@6.6")).toBe(true);
    expect(areMountPatternsEquivalent("3-M1.4-6.6mm", "3-M1.4-7mm")).toBe(false);
  });

  it("tient 25,5×25,5 (frames whoop) et 26×26 (cartes AIO) pour le même montage", () => {
    expect(areMountPatternsEquivalent("25.5x25.5", "26x26")).toBe(true);
    expect(areMountPatternsEquivalent("25.5×25.5mm", "26mm x 26mm")).toBe(true);
    expect(areMountPatternsEquivalent("26x26", "20x20")).toBe(false);
  });

  it("garde la tolérance d'arrondi historique du 5\"", () => {
    expect(areMountPatternsEquivalent("30.5x30.5", "30x30")).toBe(true);
    expect(areMountPatternsEquivalent("30.5x30.5mm (M3)", "30.5x30.5")).toBe(true);
    expect(areMountPatternsEquivalent("20x20", "30.5x30.5")).toBe(false);
  });

  it("frame-motor accepte un moteur 0702 sur une frame whoop notée autrement", () => {
    const result = checkFrameMotorCompatibility(
      { motor_mount_patterns_mm: ["3-M1.4-6.6mm"] } as never,
      { mount_pattern_mm: "3xM1.4@6.6" } as never,
    );
    expect(result.compatible).toBe(true);
  });
});

describe("équivalences de prises batterie", () => {
  it("ramène les écritures d'annonce à un seul nom", () => {
    expect(canonicalizeBatteryConnector("BT 2.0")).toBe("BT2.0");
    expect(canonicalizeBatteryConnector("bt2")).toBe("BT2.0");
    expect(canonicalizeBatteryConnector("XT60H")).toBe("XT60");
    expect(canonicalizeBatteryConnector("XT-60")).toBe("XT60");
  });

  it("BT2.0 ↔ A30 et PH2.0 ↔ NX69, dans les deux sens ; rien d'autre", () => {
    expect(areBatteryConnectorsCompatible("A30", "BT2.0")).toBe(true);
    expect(areBatteryConnectorsCompatible("BT2.0", "A30")).toBe(true);
    expect(areBatteryConnectorsCompatible("PH2.0", "NX69")).toBe(true);
    expect(areBatteryConnectorsCompatible("NX69", "PH2.0")).toBe(true);
    expect(areBatteryConnectorsCompatible("PH2.0", "BT2.0")).toBe(false);
    expect(areBatteryConnectorsCompatible("EM2.0", "BT2.0")).toBe(false);
    expect(areBatteryConnectorsCompatible("XT30", "XT60")).toBe(false);
  });
});

describe("frame ↔ FC / stack / AIO", () => {
  it("accepte une carte AIO 26×26 sur une frame whoop 25,5×25,5", () => {
    const result = checkFrameBoardMountCompatibility(
      { stack_mount_patterns_mm: ["25.5x25.5"] },
      "26x26",
    );
    expect(result?.verdict).toBe("compatible");
  });

  it("refuse une stack 30,5 sur une frame whoop", () => {
    const result = checkFrameBoardMountCompatibility(
      { stack_mount_patterns_mm: ["25.5x25.5"] },
      "30.5x30.5",
    );
    expect(result?.verdict).toBe("incompatible");
    expect(result?.frameStackMountPatternsMm).toEqual(["25.5x25.5"]);
  });

  it("ne se prononce pas sans montage de carte", () => {
    expect(checkFrameBoardMountCompatibility({ stack_mount_patterns_mm: ["20x20"] }, null)).toBeNull();
  });
});

describe("arbre moteur ↔ trou d'hélice", () => {
  it("compare au dixième près, 1 mm et 1,5 mm distincts", () => {
    expect(
      checkMotorShaftPropellerCompatibility({ shaft_diameter_mm: 1 }, { shaft_hole_mm: 1.0 })?.verdict,
    ).toBe("compatible");
    expect(
      checkMotorShaftPropellerCompatibility({ shaft_diameter_mm: 1 }, { shaft_hole_mm: 1.5 })?.verdict,
    ).toBe("incompatible");
  });

  it("ne compare pas les arbres de 5\" (arbre 4 mm, hélice M5 sur filetage)", () => {
    expect(checkMotorShaftPropellerCompatibility({ shaft_diameter_mm: 4 }, { shaft_hole_mm: 5 })).toBeNull();
    expect(checkMotorShaftPropellerCompatibility({ shaft_diameter_mm: 5 }, { shaft_hole_mm: 5 })).toBeNull();
  });

  it("ne se prononce pas sans trou d'hélice connu", () => {
    expect(checkMotorShaftPropellerCompatibility({ shaft_diameter_mm: 1 }, { shaft_hole_mm: null })).toBeNull();
  });
});

describe("taille d'hélice exacte pour une frame à conduits", () => {
  it("accepte 31 mm et 1,2 pouce dans des conduits de 31 mm", () => {
    expect(
      checkFrameDuctPropellerCompatibility({ duct_diameter_mm: 31 }, { diameter_inches: 31 / 25.4 })?.verdict,
    ).toBe("compatible");
    expect(
      checkFrameDuctPropellerCompatibility({ duct_diameter_mm: 31 }, { diameter_inches: 1.2 })?.verdict,
    ).toBe("compatible");
    expect(
      checkFrameDuctPropellerCompatibility({ duct_diameter_mm: 40 }, { diameter_inches: 1.6 })?.verdict,
    ).toBe("compatible");
  });

  it("refuse une hélice trop petite comme trop grande", () => {
    expect(
      checkFrameDuctPropellerCompatibility({ duct_diameter_mm: 40 }, { diameter_inches: 1.2 })?.verdict,
    ).toBe("incompatible");
    expect(
      checkFrameDuctPropellerCompatibility({ duct_diameter_mm: 31 }, { diameter_inches: 1.6 })?.verdict,
    ).toBe("incompatible");
  });

  it("ne se prononce pas pour une frame sans conduits (tout le 5\")", () => {
    expect(checkFrameDuctPropellerCompatibility({ duct_diameter_mm: null }, { diameter_inches: 5 })).toBeNull();
    expect(checkFrameDuctPropellerCompatibility({}, { diameter_inches: 5 })).toBeNull();
  });
});

describe("prise batterie ↔ ESC / FC / AIO", () => {
  it("accepte une batterie A30 sur une AIO BT2.0", () => {
    expect(checkBatteryConnectorCompatibility("A30", [{ connector: null }, { connector: "BT2.0", mounting: "board" }])?.verdict).toBe("compatible");
  });

  it("signale la première prise qui ne prend pas la batterie", () => {
    const result = checkBatteryConnectorCompatibility("PH2.0", [{ connector: "BT2.0", mounting: "board" }]);
    expect(result?.verdict).toBe("incompatible");
    expect(result?.deviceConnector).toBe("BT2.0");
  });

  it("ne se prononce pas sans prise connue d'un côté ou de l'autre", () => {
    expect(checkBatteryConnectorCompatibility("XT60", [{ connector: null }, { connector: undefined }])).toBeNull();
    expect(checkBatteryConnectorCompatibility(null, [{ connector: "XT60", mounting: "pigtail" }])).toBeNull();
  });

  it("tient une valeur non reconnue pour inconnue (ESC de stack « Non communiqué »)", () => {
    expect(
      checkBatteryConnectorCompatibility("XT60", [
        { connector: "Non communiqué par le fabricant", mounting: "pigtail" },
        { connector: null },
      ]),
    ).toBeNull();
    expect(canonicalizeBatteryConnector("Non communiqué par le fabricant")).toBeNull();
  });
});
