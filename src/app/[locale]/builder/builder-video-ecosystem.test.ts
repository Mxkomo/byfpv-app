// Bout en bout : une caméra DJI sur un VTX Walksnail (tous deux « Digital »)
// est refusée par l'étape caméra et par le résultat du build, avec les vrais
// messages FR et EN.
import { describe, expect, it } from "vitest";
import {
  catalogs,
  completeSelection,
  fpvCamera,
  videoTransmitter,
} from "../../../features/builder/builder-result-test-fixtures";
import { getBuilderResult } from "../../../features/builder/builder-result";
import { createIntegratedVideoTransmitter } from "../../../features/builder/builder-integrated-coverage";
import {
  testEnglishCompatTranslator,
  testFrenchCompatTranslator,
} from "../../../features/compatibility/test-compat-translator";
import { checkVideoTransmitterFpvCameraCompatibility } from "../../../features/compatibility/video-transmitter-fpv-camera-compatibility";
import { getSelectionPageState } from "./builder-selection-adapters";

const walksnailVtx = {
  ...videoTransmitter,
  id: "vtx-walksnail",
  specifications: { ...videoTransmitter.specifications, video_system: "Digital", video_ecosystem: "walksnail" as const },
};
const djiCamera = {
  ...fpvCamera,
  id: "camera-dji",
  specifications: { ...fpvCamera.specifications, video_system: "Digital", video_ecosystem: "dji" as const },
};
const walksnailCamera = {
  ...fpvCamera,
  id: "camera-walksnail",
  specifications: { ...fpvCamera.specifications, video_system: "Digital", video_ecosystem: "walksnail" as const },
};
const ecosystemCatalogs = {
  ...catalogs,
  videoTransmitters: [walksnailVtx],
  fpvCameras: [djiCamera, walksnailCamera],
};
const selection = { ...completeSelection, videoTransmitterId: walksnailVtx.id, fpvCameraId: djiCamera.id };

describe.each([
  [
    "fr",
    testFrenchCompatTranslator,
    "Le VTX est du système Walksnail, la caméra FPV du système DJI : les deux ne communiquent pas entre eux.",
  ],
  [
    "en",
    testEnglishCompatTranslator,
    "The VTX is Walksnail and the FPV camera is DJI: the two systems don't talk to each other.",
  ],
])("caméra DJI + VTX Walksnail (%s)", (_, t, expectedReason) => {
  it("le résultat du build est incompatible, avec la raison traduite", () => {
    const result = getBuilderResult(selection, ecosystemCatalogs, t);
    const check = result.compatibilityChecks.find((candidate) => candidate.id === "video-transmitter-fpv-camera");

    expect(result.status).toBe("incompatible");
    expect(check).toMatchObject({ compatible: false, compatibilityStatus: "incompatible", reasons: [expectedReason] });
  });

  it("l'étape caméra refuse la caméra DJI et garde la caméra Walksnail", () => {
    const state = getSelectionPageState({
      slug: "fpv-camera",
      selection: { ...selection, fpvCameraId: "" },
      catalogs: ecosystemCatalogs,
      t,
    });
    const option = (id: string) => state.options.find((candidate) => candidate.component.id === id);

    expect(option(djiCamera.id)).toMatchObject({
      compatibilityStatus: "incompatible",
      isDisabled: true,
      incompatibilityMessages: [expectedReason],
    });
    expect(option(walksnailCamera.id)).toMatchObject({ compatibilityStatus: "compatible", isDisabled: false });
  });
});

describe("VTX intégré d'une AIO", () => {
  it("transmet son écosystème à la règle caméra ↔ VTX", () => {
    const integrated = createIntegratedVideoTransmitter({
      id: "aio",
      brand: "Demo",
      model: "AIO",
      slug: "aio",
      integrationMode: "aio",
      integratedVideoTransmitter: {
        video_system: "Digital",
        video_ecosystem: "hdzero",
        frequency_band: "5.8 GHz",
        max_output_power_mw: 200,
        antenna_connector: "U.FL",
        includes_antenna: false,
      },
    });

    expect(integrated?.specifications.video_ecosystem).toBe("hdzero");
    expect(checkVideoTransmitterFpvCameraCompatibility(integrated!.specifications, djiCamera.specifications).verdict).toBe(
      "incompatible",
    );
  });
});
