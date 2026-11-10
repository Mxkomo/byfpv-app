import { describe, expect, it } from "vitest";
import { z } from "zod";
import { buildFieldDefinitions, describeCatalogField } from "./generic-component-publication-config";

describe("describeCatalogField", () => {
  it("detects a required text field", () => {
    expect(describeCatalogField(z.string().trim().min(1))).toEqual({
      inputType: "text",
      nullable: false,
    });
  });

  it("detects a required number field", () => {
    expect(describeCatalogField(z.number().positive())).toEqual({
      inputType: "number",
      nullable: false,
    });
  });

  it("detects a required boolean field", () => {
    expect(describeCatalogField(z.boolean())).toEqual({
      inputType: "boolean",
      nullable: false,
    });
  });

  it("detects a nullable number field", () => {
    expect(describeCatalogField(z.number().int().positive().nullable())).toEqual({
      inputType: "number",
      nullable: true,
    });
  });

  it("detects a nullable boolean field", () => {
    expect(describeCatalogField(z.boolean().nullable())).toEqual({
      inputType: "boolean",
      nullable: true,
    });
  });

  it("detects a nullable text field", () => {
    expect(describeCatalogField(z.string().trim().min(1).nullable())).toEqual({
      inputType: "text",
      nullable: true,
    });
  });
});

describe("champ optionnel ajouté après publication (includes_camera du VTX)", () => {
  it("apparaît dans le formulaire VTX comme booléen facultatif", async () => {
    const { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } = await import(
      "../generic-component-publication-configs/video-transmitter-config"
    );
    const field = buildFieldDefinitions(VIDEO_TRANSMITTER_PUBLICATION_CONFIG).find(
      (definition) => definition.name === "includes_camera",
    );
    expect(field).toMatchObject({ inputType: "boolean", nullable: true });
  });
});

describe("champ liste (entraxes de fixation du système vidéo numérique)", () => {
  it("apparaît comme liste facultative et se saisit « 20x20; 25.5x25.5 »", async () => {
    const { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } = await import(
      "../generic-component-publication-configs/digital-vtx-system-config"
    );
    const { buildGenericPublicationFormSchemas } = await import("./generic-component-publication-form");
    const field = buildFieldDefinitions(DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG).find(
      (definition) => definition.name === "mount_patterns_mm",
    );
    expect(field).toMatchObject({ inputType: "list", nullable: true });

    const { FormSchema } = buildGenericPublicationFormSchemas(DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG);
    const parse = (text: string) =>
      (FormSchema as unknown as z.ZodType<{ mount_patterns_mm?: string[] | null }>).safeParse({
        description: "",
        imageUrl: "",
        mount_patterns_mm: text,
        qualityWarningAcknowledgement: [],
      });
    expect(parse("20x20; 25.5x25.5").data?.mount_patterns_mm).toEqual(["20x20", "25.5x25.5"]);
    expect(parse("").data?.mount_patterns_mm).toBeNull();
  });
});

describe("écosystème vidéo (video_ecosystem) dans les formulaires VTX et kit numérique", () => {
  it("apparaît comme texte facultatif, vide = null", async () => {
    const { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } = await import(
      "../generic-component-publication-configs/video-transmitter-config"
    );
    const { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } = await import(
      "../generic-component-publication-configs/digital-vtx-system-config"
    );
    const { buildGenericPublicationFormSchemas } = await import("./generic-component-publication-form");
    for (const [category, fields, { FormSchema }] of [
      [
        "video-transmitter",
        buildFieldDefinitions(VIDEO_TRANSMITTER_PUBLICATION_CONFIG),
        buildGenericPublicationFormSchemas(VIDEO_TRANSMITTER_PUBLICATION_CONFIG),
      ],
      [
        "digital-vtx-system",
        buildFieldDefinitions(DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG),
        buildGenericPublicationFormSchemas(DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG),
      ],
    ] as const) {
      const field = fields.find((definition) => definition.name === "video_ecosystem");
      expect(field, category).toMatchObject({ inputType: "text", nullable: true });
      const parse = (text: string) =>
        (FormSchema as unknown as z.ZodType<{ video_ecosystem?: string | null }>).safeParse({
          description: "",
          imageUrl: "",
          video_ecosystem: text,
          qualityWarningAcknowledgement: [],
        });
      expect(parse("").data?.video_ecosystem ?? null).toBeNull();
    }
  });
});
