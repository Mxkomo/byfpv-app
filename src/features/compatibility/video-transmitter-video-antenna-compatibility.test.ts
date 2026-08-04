import { describe, expect, it } from "vitest";
import type { VideoAntennaSpecifications } from "@/features/catalog/video-antenna-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES,
  checkVideoTransmitterVideoAntennaCompatibility,
} from "./video-transmitter-video-antenna-compatibility";

const createVideoTransmitterSpecifications = (
  overrides: Partial<VideoTransmitterSpecifications> = {},
): VideoTransmitterSpecifications => ({
  transmitter_type: "Standalone VTX",
  video_system: "Analog",
  frequency_band: "5.8 GHz",
  channel_count: 8,
  min_battery_cells: 2,
  max_battery_cells: 6,
  max_output_power_mw: 600,
  fc_connection: "UART",
  uart_count_required: 1,
  antenna_connector: "U.FL",
  pit_mode_supported: true,
  microphone_supported: true,
  vtx_weight_grams: 7.5,
  ...overrides,
});

const createVideoAntennaSpecifications = (
  overrides: Partial<VideoAntennaSpecifications> = {},
): VideoAntennaSpecifications => ({
  antenna_type: "Omnidirectional",
  frequency_band: "5.8 GHz",
  polarization: "RHCP",
  connector_type: "U.FL",
  gain_dbi: 2,
  impedance_ohms: 50,
  vswr: 1.3,
  max_input_power_watts: 5,
  cable_length_mm: 80,
  antenna_length_mm: 55,
  mounting_style: "Flexible whip",
  weather_resistant: true,
  antenna_weight_grams: 3.2,
  ...overrides,
});

describe("checkVideoTransmitterVideoAntennaCompatibility", () => {
  it("accepte une même bande 5.8 GHz et un même connecteur U.FL", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "5.8 GHz",
        connector_type: "U.FL",
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une même bande 5.8 GHz et un même connecteur MMCX", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "MMCX",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "5.8 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("refuse une bande différente uniquement", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "U.FL",
      }),
    );

    expect(result.compatible).toBe(false);
  });

  it("refuse un connecteur différent uniquement", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "5.8 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(result.compatible).toBe(false);
  });

  it("refuse une bande et un connecteur différents", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code de correspondance complète correct", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications(),
      createVideoAntennaSpecifications(),
    );

    expect(result.code).toBe(
      VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorMatch,
    );
  });

  it("retourne le code de bande différente correct", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
      createVideoAntennaSpecifications({ frequency_band: "1.3 GHz" }),
    );

    expect(result.code).toBe(
      VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyDiffers,
    );
  });

  it("retourne le code de connecteur différent correct", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ antenna_connector: "U.FL" }),
      createVideoAntennaSpecifications({ connector_type: "MMCX" }),
    );

    expect(result.code).toBe(
      VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorDiffers,
    );
  });

  it("retourne le code de double différence correct", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(result.code).toBe(
      VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorDiffer,
    );
  });

  it("retourne les quatre valeurs VTX et antenne", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(result).toMatchObject({
      videoTransmitterFrequencyBand: "5.8 GHz",
      videoAntennaFrequencyBand: "1.3 GHz",
      videoTransmitterAntennaConnector: "U.FL",
      videoAntennaConnector: "MMCX",
    });
  });

  it("expose true et true pour une correspondance complète", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications(),
      createVideoAntennaSpecifications(),
    );

    expect(result.frequencyBandMatches).toBe(true);
    expect(result.connectorMatches).toBe(true);
  });

  it("expose false et true pour une bande différente", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
      createVideoAntennaSpecifications({ frequency_band: "1.3 GHz" }),
    );

    expect(result.frequencyBandMatches).toBe(false);
    expect(result.connectorMatches).toBe(true);
  });

  it("expose true et false pour un connecteur différent", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ antenna_connector: "U.FL" }),
      createVideoAntennaSpecifications({ connector_type: "MMCX" }),
    );

    expect(result.frequencyBandMatches).toBe(true);
    expect(result.connectorMatches).toBe(false);
  });

  it("expose false et false pour une double différence", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(result.frequencyBandMatches).toBe(false);
    expect(result.connectorMatches).toBe(false);
  });

  it("expose zéro message d'incompatibilité pour un résultat compatible", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications(),
      createVideoAntennaSpecifications(),
    );

    expect(result.incompatibilityMessages).toEqual([]);
  });

  it("expose exactement un message de bande pour une bande différente", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
      createVideoAntennaSpecifications({ frequency_band: "1.3 GHz" }),
    );

    expect(result.incompatibilityMessages).toHaveLength(1);
    expect(result.incompatibilityMessages[0]).toContain("bande");
    expect(result.incompatibilityMessages[0]).toContain("5.8 GHz");
    expect(result.incompatibilityMessages[0]).toContain("1.3 GHz");
  });

  it("expose exactement un message de connecteur pour un connecteur différent", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ antenna_connector: "U.FL" }),
      createVideoAntennaSpecifications({ connector_type: "MMCX" }),
    );

    expect(result.incompatibilityMessages).toHaveLength(1);
    expect(result.incompatibilityMessages[0]).toContain("connecteur");
    expect(result.incompatibilityMessages[0]).toContain("U.FL");
    expect(result.incompatibilityMessages[0]).toContain("MMCX");
  });

  it("expose deux messages dans l'ordre attendu pour une double différence", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(result.incompatibilityMessages).toHaveLength(2);
    expect(result.incompatibilityMessages[0]).toContain("bande");
    expect(result.incompatibilityMessages[0]).toContain("5.8 GHz");
    expect(result.incompatibilityMessages[0]).toContain("1.3 GHz");
    expect(result.incompatibilityMessages[1]).toContain("connecteur");
    expect(result.incompatibilityMessages[1]).toContain("U.FL");
    expect(result.incompatibilityMessages[1]).toContain("MMCX");
  });

  it("refuse une différence de casse sur la bande", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
      createVideoAntennaSpecifications({ frequency_band: "5.8 ghz" }),
    );

    expect(result.compatible).toBe(false);
    expect(result.frequencyBandMatches).toBe(false);
  });

  it("refuse une différence de casse sur le connecteur", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ antenna_connector: "U.FL" }),
      createVideoAntennaSpecifications({ connector_type: "u.fl" }),
    );

    expect(result.compatible).toBe(false);
    expect(result.connectorMatches).toBe(false);
  });

  it("ignore la polarisation", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const baseResult = checkVideoTransmitterVideoAntennaCompatibility(
      videoTransmitter,
      createVideoAntennaSpecifications({ polarization: "RHCP" }),
    );
    const changedResult = checkVideoTransmitterVideoAntennaCompatibility(
      videoTransmitter,
      createVideoAntennaSpecifications({ polarization: "LHCP" }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le gain, le VSWR et la puissance admissible", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const baseResult = checkVideoTransmitterVideoAntennaCompatibility(
      videoTransmitter,
      createVideoAntennaSpecifications({
        gain_dbi: 1.5,
        vswr: 1.5,
        max_input_power_watts: 2,
      }),
    );
    const changedResult = checkVideoTransmitterVideoAntennaCompatibility(
      videoTransmitter,
      createVideoAntennaSpecifications({
        gain_dbi: 3.5,
        vswr: 1.25,
        max_input_power_watts: 10,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie ni le VTX ni l'antenne", () => {
    const videoTransmitter = createVideoTransmitterSpecifications();
    const videoAntenna = createVideoAntennaSpecifications();
    const initialVideoTransmitter = structuredClone(videoTransmitter);
    const initialVideoAntenna = structuredClone(videoAntenna);

    checkVideoTransmitterVideoAntennaCompatibility(
      videoTransmitter,
      videoAntenna,
    );

    expect(videoTransmitter).toEqual(initialVideoTransmitter);
    expect(videoAntenna).toEqual(initialVideoAntenna);
  });

  it("associe strictement les quatre codes aux indicateurs structurés", () => {
    const fullMatch = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "5.8 GHz",
        connector_type: "U.FL",
      }),
    );
    const frequencyMismatch = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "U.FL",
      }),
    );
    const connectorMismatch = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "5.8 GHz",
        connector_type: "MMCX",
      }),
    );
    const doubleMismatch = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({
        frequency_band: "5.8 GHz",
        antenna_connector: "U.FL",
      }),
      createVideoAntennaSpecifications({
        frequency_band: "1.3 GHz",
        connector_type: "MMCX",
      }),
    );

    expect(fullMatch).toMatchObject({
      compatible: true,
      frequencyBandMatches: true,
      connectorMatches: true,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorMatch,
    });
    expect(frequencyMismatch).toMatchObject({
      compatible: false,
      frequencyBandMatches: false,
      connectorMatches: true,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyDiffers,
    });
    expect(connectorMismatch).toMatchObject({
      compatible: false,
      frequencyBandMatches: true,
      connectorMatches: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorDiffers,
    });
    expect(doubleMismatch).toMatchObject({
      compatible: false,
      frequencyBandMatches: false,
      connectorMatches: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorDiffer,
    });
  });

  describe("donnée manquante", () => {
    it("retourne missing-data quand le connecteur d'antenne du VTX est null", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        { ...createVideoTransmitterSpecifications(), antenna_connector: null },
        createVideoAntennaSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict === "missing-data") {
        expect(result.missingFields).toEqual([
          { component: "videoTransmitter", field: "antenna_connector" },
        ]);
      }
    });

    it("ne calcule ni incompatible ni compatible quand la donnée manque", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        {
          ...createVideoTransmitterSpecifications({
            frequency_band: "1.3 GHz",
          }),
          antenna_connector: null,
        },
        createVideoAntennaSpecifications({ frequency_band: "5.8 GHz" }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
    });
  });
});
