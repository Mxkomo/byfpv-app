import { describe, expect, it } from "vitest";
import type { VideoAntennaSpecifications } from "@/features/catalog/video-antenna-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import {
  VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES,
  checkVideoTransmitterVideoAntennaCompatibility,
} from "./video-transmitter-video-antenna-compatibility";
import { resolveCompatibilityDisplayMessages } from "./resolve-compatibility-message";
import {
  testEnglishCompatTranslator,
  testFrenchCompatTranslator,
} from "./test-compat-translator";

type VideoTransmitterWithNullableFrequencyAndConnector = Omit<
  VideoTransmitterSpecifications,
  "frequency_band" | "antenna_connector"
> & {
  frequency_band: string | null;
  antenna_connector: string | null;
};

type VideoAntennaWithNullableFrequencyAndConnector = Omit<
  VideoAntennaSpecifications,
  "frequency_band" | "connector_type"
> & {
  frequency_band: string | null;
  connector_type: string | null;
};

const createVideoTransmitterSpecifications = (
  overrides: Partial<VideoTransmitterWithNullableFrequencyAndConnector> = {},
): VideoTransmitterWithNullableFrequencyAndConnector => ({
  transmitter_type: "Standalone VTX",
  video_system: "Analog",
  frequency_band: "5.8 GHz",
  channel_count: 8,
  min_battery_cells: 2,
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

const createVideoAntennaSpecifications = (
  overrides: Partial<VideoAntennaWithNullableFrequencyAndConnector> = {},
): VideoAntennaWithNullableFrequencyAndConnector => ({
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
        connector_type: "TNC",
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
      createVideoAntennaSpecifications({ connector_type: "TNC" }),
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
      createVideoAntennaSpecifications({ connector_type: "TNC" }),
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
      createVideoAntennaSpecifications({ connector_type: "TNC" }),
    );

    expect(result.incompatibilityMessages).toHaveLength(1);
    expect(result.incompatibilityMessages[0]).toContain("connecteur");
    expect(result.incompatibilityMessages[0]).toContain("U.FL");
    expect(result.incompatibilityMessages[0]).toContain("TNC");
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

  it("ignore une différence de casse sur la bande", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
      createVideoAntennaSpecifications({ frequency_band: "5.8 ghz" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.frequencyBandMatches).toBe(true);
  });

  it("ignore une différence de casse sur le connecteur", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ antenna_connector: "U.FL" }),
      createVideoAntennaSpecifications({ connector_type: "u.fl" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.connectorMatches).toBe(true);
  });

  it("ignore un espacement différent entre la fréquence du VTX et de l'antenne (5.8GHz vs 5.8 GHz)", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ frequency_band: "5.8GHz" }),
      createVideoAntennaSpecifications({ frequency_band: "5.8 GHz" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.frequencyBandMatches).toBe(true);
  });

  it("ignore une casse différente sur le connecteur (u.FL vs U.FL)", () => {
    const result = checkVideoTransmitterVideoAntennaCompatibility(
      createVideoTransmitterSpecifications({ antenna_connector: "u.FL" }),
      createVideoAntennaSpecifications({ connector_type: "U.FL" }),
    );

    expect(result.compatible).toBe(true);
    expect(result.connectorMatches).toBe(true);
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
        connector_type: "TNC",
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

  describe("bandes de fréquence en plage", () => {
    it.each(["5.8GHz", "5.8 GHz", "5.8G"])(
      "accepte un VTX %s face à une antenne large bande 5.5-6.0 GHz",
      (videoTransmitterFrequencyBand) => {
        const result = checkVideoTransmitterVideoAntennaCompatibility(
          createVideoTransmitterSpecifications({
            frequency_band: videoTransmitterFrequencyBand,
            antenna_connector: "MMCX",
          }),
          createVideoAntennaSpecifications({
            frequency_band: "5.5-6.0 GHz",
            connector_type: "MMCX",
          }),
        );

        expect(result.verdict).toBe("compatible");
        expect(result.frequencyBandMatches).toBe(true);
      },
    );

    it("accepte une plage avec tiret demi-cadratin (5.3–6.2 GHz)", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ frequency_band: "5.8GHz" }),
        createVideoAntennaSpecifications({ frequency_band: "5.3–6.2 GHz" }),
      );

      expect(result.verdict).toBe("compatible");
    });

    it("accepte deux plages qui se chevauchent partiellement", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ frequency_band: "5.3-5.9 GHz" }),
        createVideoAntennaSpecifications({ frequency_band: "5.5-6.0 GHz" }),
      );

      expect(result.verdict).toBe("compatible");
    });

    it("refuse une antenne 1.3 GHz face à un VTX 5.8 GHz", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ frequency_band: "5.8GHz" }),
        createVideoAntennaSpecifications({ frequency_band: "1.3 GHz" }),
      );

      expect(result.verdict).toBe("incompatible");
      expect(result.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyDiffers,
      );
    });

    it("refuse une plage 5.5-6.0 GHz face à un VTX 1.3 GHz", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ frequency_band: "1.3 GHz" }),
        createVideoAntennaSpecifications({ frequency_band: "5.5-6.0 GHz" }),
      );

      expect(result.verdict).toBe("incompatible");
      expect(result.frequencyBandMatches).toBe(false);
    });

    it("refuse deux valeurs ponctuelles distinctes (5.75 GHz vs 5.8 GHz)", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ frequency_band: "5.8 GHz" }),
        createVideoAntennaSpecifications({ frequency_band: "5.75 GHz" }),
      );

      expect(result.verdict).toBe("incompatible");
    });

    it("garde le refus de connecteur quand la bande est couverte", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({
          frequency_band: "5.8GHz",
          antenna_connector: "U.FL",
        }),
        createVideoAntennaSpecifications({
          frequency_band: "5.5-6.0 GHz",
          connector_type: "TNC",
        }),
      );

      expect(result.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorDiffers,
      );
    });

    it.each([
      ["videoTransmitter", "Bande X", "5.5-6.0 GHz"],
      ["videoAntenna", "5.8GHz", "5.8"],
      ["videoAntenna", "5.8GHz", "2.4 GHz / 915 MHz"],
    ])(
      "retourne missing-data (jamais compatible) pour un format inconnu côté %s",
      (component, videoTransmitterFrequencyBand, videoAntennaFrequencyBand) => {
        const result = checkVideoTransmitterVideoAntennaCompatibility(
          createVideoTransmitterSpecifications({
            frequency_band: videoTransmitterFrequencyBand,
          }),
          createVideoAntennaSpecifications({
            frequency_band: videoAntennaFrequencyBand,
          }),
        );

        expect(result.verdict).toBe("missing-data");
        expect(result.compatible).toBe(false);
        expect(result.code).toBe(
          VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES
            .unrecognizedFrequencyBand,
        );
        if (result.verdict !== "missing-data") throw new Error("unreachable");
        expect(result.missingFields).toEqual([
          { component, field: "frequency_band" },
        ]);
      },
    );

    it("calcule frequencyBandMatches par chevauchement quand seul le connecteur manque des deux côtés", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({
          frequency_band: "5.8GHz",
          antenna_connector: null,
        }),
        createVideoAntennaSpecifications({
          frequency_band: "5.5-6.0 GHz",
          connector_type: null,
        }),
      );

      expect(result.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES
          .missingConnectorDataBothSides,
      );
      expect(result.frequencyBandMatches).toBe(true);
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

    it("retourne missing-data quand la bande du VTX est null", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ frequency_band: null }),
        createVideoAntennaSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "videoTransmitter",
        field: "frequency_band",
      });
    });

    it("retourne missing-data quand la bande de l'antenne est null", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications(),
        createVideoAntennaSpecifications({ frequency_band: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "videoAntenna",
        field: "frequency_band",
      });
    });

    it("retourne missing-data quand le connecteur de l'antenne est null", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications(),
        createVideoAntennaSpecifications({ connector_type: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "videoAntenna",
        field: "connector_type",
      });
    });

    it("cumule tous les champs manquants quand plusieurs sont absents", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({
          frequency_band: null,
          antenna_connector: null,
        }),
        createVideoAntennaSpecifications({
          frequency_band: null,
          connector_type: null,
        }),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toHaveLength(4);
    });

    it("ne retombe jamais sur incompatible quand une donnée manque, même en cas de double différence par ailleurs", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({
          frequency_band: null,
          antenna_connector: "U.FL",
        }),
        createVideoAntennaSpecifications({
          frequency_band: "1.3 GHz",
          connector_type: "MMCX",
        }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.verdict).not.toBe("incompatible");
    });
  });

  describe("connecteur d'antenne manquant des deux côtés", () => {
    it("retourne un code et un message dédiés, moins alarmistes, quand le connecteur manque des deux côtés", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: null }),
        createVideoAntennaSpecifications({ connector_type: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES
          .missingConnectorDataBothSides,
      );
      expect(result.message).not.toContain("bande de fréquence");
      expect(result.message).toContain("connecteur");
      expect(result.message).not.toMatch(/incompatibles? ?$/);
    });

    it("garde le code générique de donnée manquante quand seul un côté n'a pas de connecteur", () => {
      const vtxOnlyMissing = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: null }),
        createVideoAntennaSpecifications(),
      );
      const antennaOnlyMissing = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications(),
        createVideoAntennaSpecifications({ connector_type: null }),
      );

      expect(vtxOnlyMissing.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.missingData,
      );
      expect(antennaOnlyMissing.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.missingData,
      );
    });

    it("garde le code générique de donnée manquante quand le connecteur ET la bande manquent, même des deux côtés", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({
          frequency_band: null,
          antenna_connector: null,
        }),
        createVideoAntennaSpecifications({
          frequency_band: null,
          connector_type: null,
        }),
      );

      expect(result.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.missingData,
      );
    });

    it("liste bien les deux champs manquants dans missingFields", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: null }),
        createVideoAntennaSpecifications({ connector_type: null }),
      );

      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toEqual([
        { component: "videoTransmitter", field: "antenna_connector" },
        { component: "videoAntenna", field: "connector_type" },
      ]);
    });
  });

  describe("connecteurs adaptables", () => {
    it.each([
      ["MMCX", "SMA"],
      ["U.FL", "SMA"],
      ["U.FL", "RP-SMA"],
      ["MMCX", "RP-SMA"],
      ["U.FL", "MMCX"],
      ["SMA", "RP-SMA"],
    ])("%s → %s : avertissement qui nomme l'adaptateur", (vtxConnector, antennaConnector) => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: vtxConnector }),
        createVideoAntennaSpecifications({ connector_type: antennaConnector }),
      );

      expect(result).toMatchObject({
        verdict: "warning",
        compatible: true,
        code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorAdaptable,
        frequencyBandMatches: true,
        connectorMatches: false,
        adapterFromConnector: vtxConnector,
        adapterToConnector: antennaConnector,
        incompatibilityMessages: [],
      });
      expect(result.message).toContain(`${vtxConnector} vers ${antennaConnector}`);
    });

    it("nomme l'adaptateur par la famille canonique (ipex → U.FL, rp sma → RP-SMA)", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: "IPEX" }),
        createVideoAntennaSpecifications({ connector_type: "rp sma" }),
      );

      expect(result).toMatchObject({
        verdict: "warning",
        adapterFromConnector: "U.FL",
        adapterToConnector: "RP-SMA",
        videoTransmitterAntennaConnector: "IPEX",
        videoAntennaConnector: "rp sma",
      });
    });

    it("traite deux alias du même connecteur (IPEX / U.FL) comme une correspondance", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: "IPEX" }),
        createVideoAntennaSpecifications({ connector_type: "U.FL" }),
      );

      expect(result.verdict).toBe("compatible");
      expect(result.connectorMatches).toBe(true);
    });

    it("reste incompatible quand la bande diffère, même avec des connecteurs adaptables", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({
          frequency_band: "5.8 GHz",
          antenna_connector: "MMCX",
        }),
        createVideoAntennaSpecifications({
          frequency_band: "1.3 GHz",
          connector_type: "SMA",
        }),
      );

      expect(result).toMatchObject({
        verdict: "incompatible",
        compatible: false,
        code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorDiffer,
        adapterFromConnector: null,
        adapterToConnector: null,
      });
    });

    it("reste incompatible avec un connecteur hors des familles adaptables", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: "MMCX" }),
        createVideoAntennaSpecifications({ connector_type: "TNC" }),
      );

      expect(result.verdict).toBe("incompatible");
      expect(result.code).toBe(
        VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorDiffers,
      );
    });

    it("affiche l'avertissement en français et en anglais", () => {
      const result = checkVideoTransmitterVideoAntennaCompatibility(
        createVideoTransmitterSpecifications({ antenna_connector: "MMCX" }),
        createVideoAntennaSpecifications({ connector_type: "SMA" }),
      );

      expect(
        resolveCompatibilityDisplayMessages(testFrenchCompatTranslator, result, "warning"),
      ).toEqual([
        "Compatible avec adaptateur : le VTX fournit le connecteur MMCX et l’antenne vidéo attend SMA. Il faut un adaptateur MMCX vers SMA.",
      ]);
      expect(
        resolveCompatibilityDisplayMessages(testEnglishCompatTranslator, result, "warning"),
      ).toEqual([
        "Compatible with an adapter: the VTX provides the MMCX connector and the video antenna expects SMA. You need a MMCX to SMA adapter.",
      ]);
    });
  });
});
