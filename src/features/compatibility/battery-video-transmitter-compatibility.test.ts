import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES,
  checkBatteryVideoTransmitterCompatibility,
} from "./battery-video-transmitter-compatibility";

const createBatterySpecifications = (
  overrides: Partial<BatterySpecifications> = {},
): BatterySpecifications => ({
  chemistry: "LiPo",
  cell_count: 4,
  capacity_mah: 1500,
  continuous_discharge_c: 100,
  burst_discharge_c: 200,
  connector_type: "XT60",
  battery_weight_grams: 185,
  ...overrides,
});

const createVideoTransmitterSpecifications = (
  overrides: Partial<VideoTransmitterSpecifications> = {},
): VideoTransmitterSpecifications => ({
  transmitter_type: "Standalone VTX",
  video_system: "Analog",
  frequency_band: "5.8 GHz",
  channel_count: 8,
  min_battery_cells: 3,
  max_battery_cells: 6,
  power_source: "direct-battery",
  max_output_power_mw: 600,
  fc_connection: "UART",
  uart_count_required: 1,
  antenna_connector: "U.FL",
  pit_mode_supported: true,
  microphone_supported: true,
  vtx_weight_grams: 7.5,
  ...overrides,
});

describe("checkBatteryVideoTransmitterCompatibility", () => {
  it("indique qu'une batterie sous la plage est incompatible", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createVideoTransmitterSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte une batterie exactement au minimum", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 3 }),
      createVideoTransmitterSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie au milieu de la plage", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createVideoTransmitterSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie exactement au maximum", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 6 }),
      createVideoTransmitterSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une batterie au-dessus de la plage est incompatible", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createVideoTransmitterSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible correct", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createVideoTransmitterSpecifications(),
    );

    expect(result.code).toBe(
      BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRange,
    );
  });

  it("retourne le code incompatible correct", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createVideoTransmitterSpecifications(),
    );

    expect(result.code).toBe(
      BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.outsideVideoTransmitterRange,
    );
  });

  it("retourne le nombre de cellules batterie", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 5 }),
      createVideoTransmitterSpecifications(),
    );

    expect(result.batteryCellCount).toBe(5);
  });

  it("retourne le minimum VTX", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications(),
      createVideoTransmitterSpecifications({ min_battery_cells: 3 }),
    );

    expect(result.videoTransmitterMinBatteryCells).toBe(3);
  });

  it("retourne le maximum VTX", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications(),
      createVideoTransmitterSpecifications({ max_battery_cells: 6 }),
    );

    expect(result.videoTransmitterMaxBatteryCells).toBe(6);
  });

  it("inclut les valeurs dans le message compatible", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createVideoTransmitterSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.message).toContain("4S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("compatible");
  });

  it("inclut les valeurs dans le message incompatible", () => {
    const result = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createVideoTransmitterSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.message).toContain("2S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("hors plage");
  });

  it("ignore video_system", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkBatteryVideoTransmitterCompatibility(
      battery,
      createVideoTransmitterSpecifications({ video_system: "Analog" }),
    );
    const changedResult = checkBatteryVideoTransmitterCompatibility(
      battery,
      createVideoTransmitterSpecifications({ video_system: "Digital" }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore max_output_power_mw", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkBatteryVideoTransmitterCompatibility(
      battery,
      createVideoTransmitterSpecifications({ max_output_power_mw: 200 }),
    );
    const changedResult = checkBatteryVideoTransmitterCompatibility(
      battery,
      createVideoTransmitterSpecifications({ max_output_power_mw: 1600 }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore frequency_band", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkBatteryVideoTransmitterCompatibility(
      battery,
      createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
    );
    const changedResult = checkBatteryVideoTransmitterCompatibility(
      battery,
      createVideoTransmitterSpecifications({ frequency_band: "1.3 GHz" }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas la batterie", () => {
    const battery = createBatterySpecifications();
    const initialBattery = structuredClone(battery);

    checkBatteryVideoTransmitterCompatibility(
      battery,
      createVideoTransmitterSpecifications(),
    );

    expect(battery).toEqual(initialBattery);
  });

  it("ne modifie pas le VTX", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const initialVideoTransmitter = structuredClone(videoTransmitter);

    checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications(),
      videoTransmitter,
    );

    expect(videoTransmitter).toEqual(initialVideoTransmitter);
  });

  it("associe strictement compatible aux codes attendus", () => {
    const compatibleResult = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createVideoTransmitterSpecifications(),
    );
    const incompatibleResult = checkBatteryVideoTransmitterCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createVideoTransmitterSpecifications(),
    );

    expect(compatibleResult).toMatchObject({
      compatible: true,
      code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRange,
    });
    expect(incompatibleResult).toMatchObject({
      compatible: false,
      code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.outsideVideoTransmitterRange,
    });
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand min_battery_cells est null", () => {
      const result = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 4 }),
        {
          ...createVideoTransmitterSpecifications(),
          min_battery_cells: null,
        },
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "videoTransmitter", field: "min_battery_cells" },
        ]);
      }
    });

    it("retourne missing-data quand max_battery_cells est null", () => {
      const result = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 4 }),
        {
          ...createVideoTransmitterSpecifications(),
          max_battery_cells: null,
        },
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "videoTransmitter", field: "max_battery_cells" },
        ]);
      }
    });

    it("liste les deux champs quand min et max sont null", () => {
      const result = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 4 }),
        {
          ...createVideoTransmitterSpecifications(),
          min_battery_cells: null,
          max_battery_cells: null,
        },
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "videoTransmitter", field: "min_battery_cells" },
          { component: "videoTransmitter", field: "max_battery_cells" },
        ]);
      }
    });
  });

  describe("power_source régulé fixe (BEC)", () => {
    it("est compatible par défaut même sans plage de cellules renseignée", () => {
      const result = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 6 }),
        createVideoTransmitterSpecifications({
          power_source: "regulated-fixed",
          min_battery_cells: null,
          max_battery_cells: null,
        }),
      );

      expect(result.verdict).toBe("compatible");
      expect(result.compatible).toBe(true);
      expect(result.code).toBe(
        BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.regulatedFixedPowerSource,
      );
    });

    it("reste compatible quel que soit le nombre de cellules de la batterie", () => {
      const lowCells = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 1 }),
        createVideoTransmitterSpecifications({
          power_source: "regulated-fixed",
          min_battery_cells: null,
          max_battery_cells: null,
        }),
      );
      const highCells = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 8 }),
        createVideoTransmitterSpecifications({
          power_source: "regulated-fixed",
          min_battery_cells: null,
          max_battery_cells: null,
        }),
      );

      expect(lowCells.compatible).toBe(true);
      expect(highCells.compatible).toBe(true);
    });

    it("prime sur une plage de cellules renseignée : ignore la plage", () => {
      const result = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 8 }),
        createVideoTransmitterSpecifications({
          power_source: "regulated-fixed",
          min_battery_cells: 2,
          max_battery_cells: 4,
        }),
      );

      expect(result.verdict).toBe("compatible");
      expect(result.code).toBe(
        BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.regulatedFixedPowerSource,
      );
    });
  });

  describe("power_source null (non déterminé)", () => {
    it("retourne toujours missing-data si la plage de cellules est absente", () => {
      const result = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 4 }),
        createVideoTransmitterSpecifications({
          power_source: null,
          min_battery_cells: null,
          max_battery_cells: null,
        }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.code).toBe(
        BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.missingData,
      );
    });

    it("vérifie quand même la plage si elle est renseignée malgré power_source null", () => {
      const result = checkBatteryVideoTransmitterCompatibility(
        createBatterySpecifications({ cell_count: 4 }),
        createVideoTransmitterSpecifications({
          power_source: null,
          min_battery_cells: 3,
          max_battery_cells: 6,
        }),
      );

      expect(result.verdict).toBe("compatible");
      expect(result.code).toBe(
        BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRange,
      );
    });
  });
});
