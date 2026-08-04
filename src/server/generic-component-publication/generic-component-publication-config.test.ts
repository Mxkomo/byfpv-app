import { describe, expect, it } from "vitest";
import { z } from "zod";
import { describeCatalogField } from "./generic-component-publication-config";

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
