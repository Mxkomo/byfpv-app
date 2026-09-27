import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "@/lib/supabase/server";
import { getFrames } from "./get-frames";
import {
  FrameSpecificationsValidationError,
  mapFrameRows,
  type ComponentFrameRow,
} from "./frame-catalog";

const validSpecifications = {
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16", "19x19"],
  stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
  camera_widths_mm: [19, 20],
  frame_weight_grams: 118,
  frame_format: "freestyle-x",
  digital_vtx_mount_patterns_mm: null,
};

const createFrameRow = (
  overrides: Partial<ComponentFrameRow> = {},
): ComponentFrameRow => ({
  id: "frame-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Frame 5",
  slug: "byfpv-demo-frame-5",
  description: "Donnée fictive de démonstration.",
  image_url: null,
  price_cents: null,
  specifications: validSpecifications,
  ...overrides,
});

describe("mapFrameRows", () => {
  it("transforme une ligne Supabase valide", () => {
    const [frame] = mapFrameRows([createFrameRow()]);

    expect(frame).toMatchObject({
      id: "frame-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo Frame 5",
      slug: "byfpv-demo-frame-5",
      description: "Donnée fictive de démonstration.",
      imageUrl: null,
      priceCents: null,
      specifications: validSpecifications,
    });
  });

  it("conserve l'ordre reçu pour plusieurs lignes", () => {
    const frames = mapFrameRows([
      createFrameRow({ id: "frame-a", model: "Frame A", slug: "frame-a" }),
      createFrameRow({ id: "frame-b", model: "Frame B", slug: "frame-b" }),
    ]);

    expect(frames.map((frame) => frame.model)).toEqual(["Frame A", "Frame B"]);
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapFrameRows([
        createFrameRow({
          specifications: {
            ...validSpecifications,
            frame_weight_grams: -10,
          },
        }),
      ]),
    ).toThrow(FrameSpecificationsValidationError);
  });

  it("refuse une propriété supplémentaire dans specifications", () => {
    expect(() =>
      mapFrameRows([
        createFrameRow({
          specifications: {
            ...validSpecifications,
            unexpected_field: true,
          },
        }),
      ]),
    ).toThrow(FrameSpecificationsValidationError);
  });

  it("accepte une liste vide comme résultat vide", () => {
    expect(mapFrameRows([])).toEqual([]);
  });

  it("conserve les champs d'affichage attendus", () => {
    const [frame] = mapFrameRows([
      createFrameRow({
        image_url: "https://example.invalid/frame.webp",
      }),
    ]);

    expect(Object.keys(frame).sort()).toEqual([
      "brand",
      "description",
      "id",
      "imageUrl",
      "model",
      "priceCents",
      "slug",
      "specifications",
    ]);
    expect(frame.imageUrl).toBe("https://example.invalid/frame.webp");
  });
});

describe("getFrames is_fixture filter", () => {
  it("excludes fixture components so test/QA data never reaches the Builder", async () => {
    const eqCalls: [string, unknown][] = [];
    const categoryQuery = {
      select: () => categoryQuery,
      eq: () => categoryQuery,
      maybeSingle: () =>
        Promise.resolve({ data: { id: "frame-category-id" }, error: null }),
    };
    const componentsQuery = {
      select: () => componentsQuery,
      eq: (column: string, value: unknown) => {
        eqCalls.push([column, value]);
        return componentsQuery;
      },
      order: () => componentsQuery,
      range: () => ({
        overrideTypes: () => Promise.resolve({ data: [], error: null, count: 0 }),
      }),
    };
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === "component_categories" ? categoryQuery : componentsQuery,
    } as never);

    await getFrames();

    expect(eqCalls).toContainEqual(["catalog_status", "active"]);
    expect(eqCalls).toContainEqual(["is_fixture", false]);
  });
});
