import { describe, expect, it } from "vitest";
import { prepareFpvCameraPublicationDraft } from "../provider-publication-readiness/fpv-camera-publication-draft";
import { ProviderProductComponentPublicationFormError, parseProviderProductComponentPublicationForm } from ".";

const CAMERA_FIELDS = {
  intent: "publish",
  brand: "Foxeer",
  model: "Razer Mini V3",
  slug: "foxeer-razer-mini-v3",
  description: "",
  imageUrl: "",
  camera_type: "",
  video_system: "PAL",
  sensor_type: "",
  aspect_ratio: "4:3",
  video_resolution: "1200TVL",
  frame_rate_fps: "",
  field_of_view_degrees: "",
  min_input_voltage_volts: "5",
  max_input_voltage_volts: "25",
  camera_format: "",
  camera_width_mm: "19",
  low_light_supported: "",
  camera_weight_grams: "",
};

function parse(values: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(values)) formData.append(key, value);
  return parseProviderProductComponentPublicationForm({
    category: "fpv-camera",
    providerProductId: "provider-product-fpv-camera",
    formData,
  });
}

describe("formulaire de publication caméra : écosystème vidéo", () => {
  it("transmet une valeur cohérente avec le système vidéo", () => {
    const parsed = parse({ ...CAMERA_FIELDS, video_ecosystem: "analog" });
    expect(parsed.executionArguments.input.overrides.specifications?.video_ecosystem).toBe("analog");
  });

  it("champ vide = null (non communiqué), champ absent = rien : jamais obligatoire", () => {
    expect(parse({ ...CAMERA_FIELDS, video_ecosystem: "" }).executionArguments.input.overrides.specifications?.video_ecosystem).toBeNull();
    expect(parse(CAMERA_FIELDS).executionArguments.input.overrides.specifications).not.toHaveProperty("video_ecosystem");
  });

  it.each([
    ["dji", "PAL"],
    ["analog", "Digital"],
  ])("refuse %s avec le système vidéo %s, comme pour les VTX", (video_ecosystem, video_system) => {
    expect(() => parse({ ...CAMERA_FIELDS, video_system, video_ecosystem })).toThrow(
      ProviderProductComponentPublicationFormError,
    );
    try {
      parse({ ...CAMERA_FIELDS, video_system, video_ecosystem });
    } catch (error) {
      expect((error as ProviderProductComponentPublicationFormError).issues.map((issue) => issue.field)).toContain(
        "video_ecosystem",
      );
    }
  });

  it("refuse une valeur hors liste", () => {
    expect(() => parse({ ...CAMERA_FIELDS, video_ecosystem: "vista" })).toThrow(ProviderProductComponentPublicationFormError);
  });
});

describe("brouillon de publication caméra : écosystème vidéo", () => {
  const providerProduct = {
    providerProductId: "provider-product-fpv-camera",
    reviewStatus: "approved" as const,
    reviewedCategory: "fpv-camera" as const,
    title: "Foxeer Razer Mini V3 1200TVL FPV Camera",
    imageUrl: null,
    classification: { category: "fpv-camera" as const, confidence: "high" as const },
  };
  const overrides = (video_ecosystem?: string | null) =>
    parse({ ...CAMERA_FIELDS, ...(video_ecosystem === undefined ? {} : { video_ecosystem: video_ecosystem ?? "" }) })
      .executionArguments.input.overrides;

  it("un écosystème absent ne bloque pas la publication", () => {
    const draft = prepareFpvCameraPublicationDraft({ providerProduct, extraction: null, overrides: overrides() });
    expect(draft.specifications.video_ecosystem.status).toBe("missing");
    expect(draft.readiness.missingFields).not.toContain("specifications.video_ecosystem");
  });

  it("une valeur confirmée part dans les spécifications", () => {
    const draft = prepareFpvCameraPublicationDraft({ providerProduct, extraction: null, overrides: overrides("analog") });
    expect(draft.specifications.video_ecosystem).toMatchObject({ status: "confirmed", value: "analog" });
  });

  it("refuse un écosystème incohérent avec le système vidéo", () => {
    expect(() =>
      prepareFpvCameraPublicationDraft({
        providerProduct,
        extraction: null,
        overrides: { specifications: { video_system: "PAL", video_ecosystem: "walksnail" } },
      }),
    ).toThrow(/video_ecosystem doit correspondre à video_system/);
  });
});
