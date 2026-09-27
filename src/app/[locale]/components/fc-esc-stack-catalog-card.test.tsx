import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../../i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => createElement("a", props),
}));
vi.mock("next-intl", async () => {
  const messages = (
    await import("../../../../messages/fr.json")
  ).default as Record<string, unknown>;

  function resolve(path: string) {
    return path
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object"
            ? (acc as Record<string, unknown>)[part]
            : undefined,
        messages,
      );
  }

  return {
    useLocale: () => "fr",
    useTranslations: (namespace?: string) =>
      (key: string, params?: Record<string, unknown>) => {
        const value = resolve(namespace ? `${namespace}.${key}` : key);

        if (typeof value !== "string") {
          return key;
        }

        return params
          ? Object.entries(params).reduce(
              (text, [paramKey, paramValue]) =>
                text.replaceAll(`{${paramKey}}`, String(paramValue)),
              value,
            )
          : value;
      },
  };
});

import { mapFcEscStackRow } from "../../../features/catalog/get-fc-esc-stacks";
import {
  FcEscStackCatalogCard,
  getActiveFcEscStacks,
} from "./fc-esc-stack-catalog-card";

const bundleId = "11111111-1111-4111-8111-111111111111";

function stack(catalogStatus: "active" | "withdrawn") {
  return mapFcEscStackRow(
    {
      id: bundleId,
      brand: "ByFPV Test Lab",
      model: "Core F7 55A Stack",
      slug: "byfpv-test-lab-core-f7-55a-stack",
      description: "Stack fictive",
      image_url: null,
      total_weight_grams: 25,
      catalog_status: catalogStatus,
      component_bundle_items: [
        { role: "flight-controller", specifications: { controller_type: "F7", mcu: "STM32F722", gyro: "ICM42688P", uart_count: 6, motor_output_count: 8, min_battery_cells: 3, max_battery_cells: 6, mount_pattern_mm: "30.5x30.5", firmware: "Betaflight", has_osd: true, blackbox_storage_mb: 16, has_barometer: true, fc_weight_grams: 8 } },
        { role: "esc", specifications: { esc_type: "4-in-1", motor_output_count: 4, continuous_current_amps: 55, burst_current_amps: 65, min_battery_cells: 3, max_battery_cells: 6, mount_pattern_mm: "30.5x30.5", firmware: "AM32", power_connector_type: "XT60", esc_weight_grams: 16 } },
      ],
    },
    { offer: { public_bundle_id: bundleId, country_code: "FR", availability_status: "available", price_amount: "94.90", price_currency: "EUR" }, market: "FR" },
  );
}

describe("FcEscStackCatalogCard", () => {
  it("keeps an active stack once, hides a withdrawn stack and exposes its detail link", () => {
    const active = stack("active");
    const stacks = getActiveFcEscStacks([active, stack("withdrawn")]);

    expect(stacks).toEqual([active]);

    const html = renderToStaticMarkup(
      createElement(FcEscStackCatalogCard, { stack: active }),
    );

    expect(html).toContain("Stack FC + ESC");
    expect(html).toContain("94,90");
    expect(html).toContain(
      "/builder/components/fc-esc-stack/byfpv-test-lab-core-f7-55a-stack",
    );
  });
});
