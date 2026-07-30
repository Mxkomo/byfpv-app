import { describe, expect, it, vi } from "vitest";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import { FcEscStackPublicationRepositoryError } from "./fc-esc-stack-publication-repository-errors";
import type {
  FcEscStackPublicationRepository,
  PublishFcEscStackInput,
  PublishFcEscStackResult,
} from "./fc-esc-stack-publication-repository-types";
import type { FcEscStackPublicationDraft } from "./fc-esc-stack-publication-types";
import { publishFcEscStackProviderProduct } from "./fc-esc-stack-publication";

const flightControllerSpecifications: FlightControllerSpecifications = {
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
};

const escSpecifications: EscSpecifications = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 50,
  burst_current_amps: 60,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "BLHeli_32",
  power_connector_type: "XT60",
  esc_weight_grams: 15,
};

function validDraft(
  overrides: Partial<FcEscStackPublicationDraft> = {},
): FcEscStackPublicationDraft {
  return {
    providerProductId: "provider-stack-1",
    bundleType: "fc-esc-stack",
    integrationMode: "two-board-stack",
    brand: "ByFPV",
    model: "F405 50A Stack",
    slug: "byfpv-f405-50a-stack",
    description: "A complete FC and ESC stack.",
    imageUrl: "https://example.com/stack.jpg",
    mountPatternMm: "30.5x30.5",
    fcEscConnection: "board-to-board",
    stackHeightMm: 13,
    totalWeightGrams: 23,
    items: [
      {
        role: "flight-controller",
        specifications: { ...flightControllerSpecifications },
      },
      {
        role: "esc",
        specifications: { ...escSpecifications },
      },
    ],
    ...overrides,
  };
}

function createRepository(overrides: Partial<PublishFcEscStackResult> = {}) {
  const publish = vi.fn(
    async (
      input: PublishFcEscStackInput,
    ): Promise<PublishFcEscStackResult> => ({
      providerProductId: input.providerProductId,
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      slug: input.stack.slug,
      publicationStatus: "published",
      changed: true,
      ...overrides,
    }),
  );

  return {
    publish,
    repository: { publish } satisfies FcEscStackPublicationRepository,
  };
}

describe("publishFcEscStackProviderProduct", () => {
  it("revalidates and publishes a normalized stack", async () => {
    const { repository, publish } = createRepository();
    const publishedAt = new Date("2026-07-23T12:00:00.000Z");

    const result = await publishFcEscStackProviderProduct({
      repository,
      input: {
        providerProductId: "  provider-stack-1  ",
        draft: validDraft({
          providerProductId: " provider-stack-1 ",
          brand: "  ByFPV  ",
          model: "  F405 50A Stack  ",
          slug: "  byfpv-f405-50a-stack  ",
        }),
      },
      clock: { now: () => publishedAt },
    });

    expect(result).toMatchObject({
      providerProductId: "provider-stack-1",
      publicationStatus: "published",
      changed: true,
    });

    expect(publish).toHaveBeenCalledOnce();
    expect(publish).toHaveBeenCalledWith({
      providerProductId: "provider-stack-1",
      structuredSourceRevision: 1,
      publishedAt,
      stack: expect.objectContaining({
        brand: "ByFPV",
        model: "F405 50A Stack",
        slug: "byfpv-f405-50a-stack",
        bundleType: "fc-esc-stack",
        catalogStatus: "active",
        withdrawnAt: null,
      }),
    });
  });

  it("does not call the repository when the draft has blockers", async () => {
    const { repository, publish } = createRepository();

    await expect(
      publishFcEscStackProviderProduct({
        repository,
        input: {
          providerProductId: "provider-stack-1",
          draft: validDraft({ slug: "   " }),
        },
      }),
    ).rejects.toMatchObject({
      name: "FcEscStackPublicationError",
      code: "draft-not-ready",
      blockers: expect.arrayContaining([
        expect.objectContaining({ code: "missing-slug" }),
      ]),
    });

    expect(publish).not.toHaveBeenCalled();
  });

  it("rejects inconsistent provider product identifiers", async () => {
    const { repository, publish } = createRepository();

    await expect(
      publishFcEscStackProviderProduct({
        repository,
        input: {
          providerProductId: "provider-stack-1",
          draft: validDraft({
            providerProductId: "provider-stack-2",
          }),
        },
      }),
    ).rejects.toMatchObject({
      code: "invalid-input",
    });

    expect(publish).not.toHaveBeenCalled();
  });

  it("returns an unchanged idempotent publication result", async () => {
    const { repository } = createRepository({ changed: false });

    await expect(
      publishFcEscStackProviderProduct({
        repository,
        input: {
          providerProductId: "provider-stack-1",
          draft: validDraft(),
        },
      }),
    ).resolves.toMatchObject({
      publicationStatus: "published",
      changed: false,
    });
  });

  it("maps typed repository errors to application errors", async () => {
    const repository: FcEscStackPublicationRepository = {
      async publish() {
        throw new FcEscStackPublicationRepositoryError(
          "bundle-slug-conflict",
          "Une stack publique utilise déjà ce slug.",
        );
      },
    };

    await expect(
      publishFcEscStackProviderProduct({
        repository,
        input: {
          providerProductId: "provider-stack-1",
          draft: validDraft(),
        },
      }),
    ).rejects.toMatchObject({
      name: "FcEscStackPublicationError",
      code: "bundle-slug-conflict",
      message: "Une stack publique utilise déjà ce slug.",
    });
  });

  it("does not expose unexpected repository errors", async () => {
    const repository: FcEscStackPublicationRepository = {
      async publish() {
        throw new Error("database password leaked");
      },
    };

    await expect(
      publishFcEscStackProviderProduct({
        repository,
        input: {
          providerProductId: "provider-stack-1",
          draft: validDraft(),
        },
      }),
    ).rejects.toMatchObject({
      code: "repository-error",
      message: "Publication de la stack FC/ESC impossible.",
    });
  });
});
