import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { FcEscStackPublicationDraft } from "@/server/fc-esc-stack-publication/fc-esc-stack-publication-types";
import { ProviderProductFcEscStackCanonicalPublicationForm } from "./provider-product-fc-esc-stack-canonical-publication-form";

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useActionState: () => [null, vi.fn(), false],
  };
});

const draft = Object.freeze({
  providerProductId: "provider-stack-1",
  bundleType: "fc-esc-stack",
  integrationMode: "two-board-stack",
  brand: "ByFPV",
  model: "F405 50A Stack",
  slug: "byfpv-f405-50a-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 13,
  totalWeightGrams: 23,
  items: Object.freeze([
    Object.freeze({
      role: "flight-controller" as const,
      specifications: Object.freeze({
        controller_type: "Standalone FC",
        mcu: "F405",
        gyro: "BMI270",
        uart_count: 5,
        motor_output_count: 8,
        min_battery_cells: 3,
        max_battery_cells: 6,
        mount_pattern_mm: "30.5x30.5",
        firmware: "Betaflight",
        has_osd: true,
        blackbox_storage_mb: 16,
        has_barometer: false,
        fc_weight_grams: 8,
      }),
    }),
    Object.freeze({
      role: "esc" as const,
      specifications: Object.freeze({
        esc_type: "4-in-1",
        motor_output_count: 4,
        continuous_current_amps: 50,
        burst_current_amps: 60,
        min_battery_cells: 3,
        max_battery_cells: 6,
        mount_pattern_mm: "30.5x30.5",
        firmware: "AM32",
        power_connector_type: "XT60",
        esc_weight_grams: 15,
      }),
    }),
  ]),
}) satisfies FcEscStackPublicationDraft;

describe("ProviderProductFcEscStackCanonicalPublicationForm", () => {
  it("renders the canonical draft and only submits source identifiers", () => {
    const html = renderToStaticMarkup(
      createElement(ProviderProductFcEscStackCanonicalPublicationForm, {
        action: vi.fn(),
        extractionId: "extraction-stack-1",
        extractorVersion: "spec-rules-v3",
        draft,
      }),
    );

    expect(html).toContain("ByFPV");
    expect(html).toContain("F405 50A Stack");
    expect(html).toContain("BMI270");
    expect(html).toContain("50 A");
    expect(html).toContain('name="providerProductId"');
    expect(html).toContain('value="provider-stack-1"');
    expect(html).toContain('name="extractionId"');
    expect(html).toContain('value="extraction-stack-1"');
    expect(html).not.toContain('name="fcMcu"');
    expect(html).not.toContain('name="escContinuousCurrentAmps"');
  });
});
