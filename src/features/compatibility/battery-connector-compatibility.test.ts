import { describe, expect, it } from "vitest";
import { checkBatteryConnectorCompatibility } from "./battery-connector-compatibility";
import { resolveCompatibilityMessage } from "./resolve-compatibility-message";
import { testEnglishCompatTranslator, testFrenchCompatTranslator } from "./test-compat-translator";

describe("prise batterie : pigtail à remplacer ou prise intégrée", () => {
  it("avertit seulement quand la prise différente est sur un câble soudable (XT30 sur un ESC XT60)", () => {
    const result = checkBatteryConnectorCompatibility("XT30", [
      { connector: "XT60", mounting: "pigtail" },
      { connector: null },
    ]);

    expect(result?.verdict).toBe("warning");
    expect(result?.compatible).toBe(true);
    expect(result?.code).toBe("BATTERY_CONNECTOR_PIGTAIL_TO_REPLACE");
    expect(result?.batteryConnector).toBe("XT30");
    expect(result?.deviceConnector).toBe("XT60");
  });

  it("reste incompatible sur une prise intégrée à la carte (AIO whoop BT2.0)", () => {
    const result = checkBatteryConnectorCompatibility("PH2.0", [
      { connector: null },
      { connector: "BT2.0", mounting: "board" },
    ]);

    expect(result?.verdict).toBe("incompatible");
    expect(result?.code).toBe("BATTERY_CONNECTOR_DIFFERS");
  });

  it("reste incompatible quand le montage de la prise est inconnu (jamais supposé remplaçable)", () => {
    expect(checkBatteryConnectorCompatibility("XT30", [{ connector: "XT60" }])?.verdict).toBe(
      "incompatible",
    );
    expect(
      checkBatteryConnectorCompatibility("XT30", [{ connector: "XT60", mounting: null }])?.verdict,
    ).toBe("incompatible");
  });

  it("une prise intégrée incompatible l'emporte sur un pigtail à remplacer", () => {
    const result = checkBatteryConnectorCompatibility("XT30", [
      { connector: "XT60", mounting: "pigtail" },
      { connector: "BT2.0", mounting: "board" },
    ]);

    expect(result?.verdict).toBe("incompatible");
    expect(result?.deviceConnector).toBe("BT2.0");
  });

  it("une prise identique ou équivalente reste compatible, quel que soit le montage", () => {
    expect(
      checkBatteryConnectorCompatibility("XT60", [{ connector: "XT60H", mounting: "pigtail" }])?.verdict,
    ).toBe("compatible");
    expect(
      checkBatteryConnectorCompatibility("A30", [{ connector: "BT2.0", mounting: "board" }])?.verdict,
    ).toBe("compatible");
  });

  it("traduit l'avertissement en français et en anglais", () => {
    const result = checkBatteryConnectorCompatibility("XT30", [
      { connector: "XT60", mounting: "pigtail" },
    ])!;

    expect(resolveCompatibilityMessage(testFrenchCompatTranslator, result)).toBe(
      "Prise à remplacer : la batterie a une prise XT30 et le câble d’alimentation se termine par une prise XT60. Il faut souder une prise XT30 à la place.",
    );
    expect(resolveCompatibilityMessage(testEnglishCompatTranslator, result)).toBe(
      "Plug to replace: the battery uses XT30 and the power lead ends in XT60. Solder XT30 onto the lead in its place.",
    );
  });
});
