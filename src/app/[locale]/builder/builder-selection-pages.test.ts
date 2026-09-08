import { describe, expect, it } from "vitest";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
  BUILDER_COMPONENT_SELECTION_PATHS,
  getBuilderComponentRoute,
} from "../../../features/builder/builder-component-routes";
import {
  BUILDER_SELECTION_STEPS,
  updateSelectionAfterFrameChange,
  type BuilderSelectionIds,
} from "./builder-battery-selection";
import {
  getBuilderDashboardSlotStates,
  getBuilderSelectionProgress,
  getFrameDashboardSlotState,
  resolveSelectedFrame,
} from "./builder-dashboard-state";
import { filterFramesBySearch } from "./builder-frame-selection";
import { BUILDER_COMPONENT_CATEGORIES } from "./builder-selection-categories";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";

const createFrame = ({
  id,
  brand,
  model,
}: {
  id: string;
  brand: string;
  model: string;
}): CatalogFrame => ({
  id,
  brand,
  model,
  slug: id,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 118,
    frame_format: "Freestyle",
    digital_vtx_mount_patterns_mm: null,
  },
});

const alphaFrame = createFrame({
  id: "frame-alpha",
  brand: "ByFPV Demo",
  model: "Alpha Frame",
});
const betaFrame = createFrame({
  id: "frame-beta",
  brand: "Rotor Lab",
  model: "Beta Cruiser",
});
const gammaFrame = createFrame({
  id: "frame-gamma",
  brand: "Sky Yard",
  model: "Gamma Demo",
});
const frames = [alphaFrame, betaFrame, gammaFrame];

const catalogs: BuilderCatalogs = {
  frames,
  motors: [],
  propellers: [],
  batteries: [],
  escs: [],
  flightControllers: [],
  fcEscStacks: [],
  historicalFcEscStacks: [],
  radioReceivers: [],
  videoTransmitters: [],
  gpsModules: [],
  buzzers: [],
  fpvCameras: [],
  videoAntennas: [],
  digitalVtxSystems: [],
};

function createCompleteSelection(): BuilderSelectionIds {
  return {
    frameId: "frame-alpha",
    propellerId: "propeller-1",
    motorId: "motor-1",
    batteryId: "battery-1",
    fcEscStackId: "",
    escId: "esc-1",
    flightControllerId: "fc-1",
    radioReceiverId: "rx-1",
    videoTransmitterId: "vtx-1",
    gpsModuleId: "gps-1",
    buzzerId: "buzzer-1",
    fpvCameraId: "camera-1",
    videoAntennaId: "antenna-1",
    digitalVtxSystemId: "",
  };
}

describe("builder selection pages", () => {
  it("contient exactement treize catégories", () => {
    expect(BUILDER_COMPONENT_CATEGORIES).toHaveLength(13);
  });

  it("conserve les douze catégories de sélection dans l'ordre attendu", () => {
    expect(
      BUILDER_COMPONENT_CATEGORIES.filter(
        (category) => category.slug !== "digital-vtx-system",
      ).map((category) => category.title),
    ).toEqual(BUILDER_SELECTION_STEPS);
  });

  it("déclare treize slugs uniques", () => {
    expect(new Set(BUILDER_COMPONENT_ROUTE_SLUGS).size).toBe(13);
  });

  it("déclare les treize chemins de sélection exacts", () => {
    expect(BUILDER_COMPONENT_SELECTION_PATHS).toEqual([
      "/builder/select/frame",
      "/builder/select/propeller",
      "/builder/select/motor",
      "/builder/select/battery",
      "/builder/select/esc",
      "/builder/select/flight-controller",
      "/builder/select/radio-receiver",
      "/builder/select/video-transmitter",
      "/builder/select/gps-module",
      "/builder/select/buzzer",
      "/builder/select/fpv-camera",
      "/builder/select/video-antenna",
      "/builder/select/digital-vtx-system",
    ]);
  });

  it("reconnaît la route Frame", () => {
    expect(getBuilderComponentRoute("frame")?.path).toBe(
      "/builder/select/frame",
    );
  });

  it("reconnaît les douze autres routes de sélection", () => {
    const routes = BUILDER_COMPONENT_ROUTE_SLUGS.filter(
      (slug) => slug !== "frame",
    ).map((slug) => getBuilderComponentRoute(slug)?.path);

    expect(routes).toHaveLength(12);
    expect(routes.every(Boolean)).toBe(true);
  });

  it("ne retourne aucune configuration pour un slug inconnu", () => {
    expect(getBuilderComponentRoute("unknown")).toBeUndefined();
  });

  it("crée une sélection vide avec exactement treize chaînes vides", () => {
    expect(createEmptyBuilderSelectionIds()).toEqual({
      frameId: "",
      propellerId: "",
      motorId: "",
      batteryId: "",
      fcEscStackId: "",
      escId: "",
      flightControllerId: "",
      radioReceiverId: "",
      videoTransmitterId: "",
      gpsModuleId: "",
      buzzerId: "",
      fpvCameraId: "",
      videoAntennaId: "",
      digitalVtxSystemId: "",
    });
  });

  it("crée des objets de sélection vide indépendants", () => {
    const firstSelection = createEmptyBuilderSelectionIds();
    const secondSelection = createEmptyBuilderSelectionIds();

    firstSelection.frameId = "frame-alpha";

    expect(secondSelection.frameId).toBe("");
  });

  it("calcule une progression à zéro sur une sélection vide", () => {
    expect(getBuilderSelectionProgress(createEmptyBuilderSelectionIds())).toEqual({
      selectedCount: 0,
      totalCount: 9,
      label: "0 / 9 composants sélectionnés",
    });
  });

  it("calcule une progression à un avec uniquement une frame", () => {
    const selection = createEmptyBuilderSelectionIds();
    selection.frameId = "frame-alpha";

    expect(getBuilderSelectionProgress(selection).label).toBe(
      "1 / 9 composants sélectionnés",
    );
  });

  it("calcule une progression complète avec tous les IDs renseignés (GPS et buzzer exclus du décompte, optionnels)", () => {
    expect(getBuilderSelectionProgress(createCompleteSelection()).label).toBe(
      "9 / 9 composants sélectionnés",
    );
  });

  it("résout une frame valide depuis frameId", () => {
    expect(resolveSelectedFrame(createCompleteSelection(), catalogs)).toBe(
      alphaFrame,
    );
  });

  it("traite un ID de frame absent comme aucune sélection", () => {
    const selection = createEmptyBuilderSelectionIds();
    selection.frameId = "missing-frame";

    expect(resolveSelectedFrame(selection, catalogs)).toBeUndefined();
  });

  it("affiche Choisir pour l'état dashboard Frame sans sélection", () => {
    const state = getFrameDashboardSlotState({
      selection: createEmptyBuilderSelectionIds(),
      catalogs,
    });

    expect(state.value).toBeNull();
    expect(state.actionLabel).toBe("choose");
  });

  it("affiche Modifier pour l'état dashboard Frame avec sélection", () => {
    const state = getFrameDashboardSlotState({
      selection: createCompleteSelection(),
      catalogs,
    });

    expect(state.value).toBe("ByFPV Demo — Alpha Frame");
    expect(state.actionLabel).toBe("modify");
  });

  it("produit un état désactivé quand un prérequis manque", () => {
    const slotStates = getBuilderDashboardSlotStates({
      selection: createEmptyBuilderSelectionIds(),
      catalogs,
    });

    expect(slotStates[1]?.isDisabled).toBe(true);
    expect(slotStates[1]?.href).toBeNull();
  });

  it("expose une raison explicite quand un prérequis manque", () => {
    const slotStates = getBuilderDashboardSlotStates({
      selection: createEmptyBuilderSelectionIds(),
      catalogs,
    });

    expect(slotStates[1]?.message).toEqual({
      kind: "missingPrerequisite",
      target: "frame",
    });
  });

  it("retourne toutes les frames avec une recherche vide", () => {
    expect(filterFramesBySearch(frames, "")).toEqual(frames);
  });

  it("recherche par marque sans tenir compte de la casse", () => {
    expect(filterFramesBySearch(frames, "rotor")).toEqual([betaFrame]);
  });

  it("recherche par modèle sans tenir compte de la casse", () => {
    expect(filterFramesBySearch(frames, "GAMMA")).toEqual([gammaFrame]);
  });

  it("trim les espaces de recherche", () => {
    expect(filterFramesBySearch(frames, "  byfpv demo  ")).toEqual([
      alphaFrame,
    ]);
  });

  it("conserve l'ordre du catalogue après filtrage", () => {
    expect(filterFramesBySearch(frames, "demo")).toEqual([
      alphaFrame,
      gammaFrame,
    ]);
  });

  it("applique la cascade Frame sans muter la sélection d'origine", () => {
    const originalSelection = createCompleteSelection();
    const originalSnapshot = structuredClone(originalSelection);
    const nextSelection = updateSelectionAfterFrameChange(
      originalSelection,
      "frame-beta",
    );

    expect(nextSelection).toEqual({
      ...createEmptyBuilderSelectionIds(),
      frameId: "frame-beta",
      propellerId: "propeller-1",
    });
    expect(originalSelection).toEqual(originalSnapshot);
  });
});
