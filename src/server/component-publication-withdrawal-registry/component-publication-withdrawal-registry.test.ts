import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
} from "../../features/builder/builder-component-routes";
import { withdrawPublishedBattery } from "../battery-publication-withdrawal/battery-publication-withdrawal";
import { withdrawPublishedEsc } from "../esc-publication-withdrawal/esc-publication-withdrawal";
import { withdrawPublishedFlightController } from "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal";
import { ComponentPublicationDomainError } from "../component-publication/component-publication-errors";
import { withdrawPublishedFrame } from "../frame-publication-withdrawal/frame-publication-withdrawal";
import { withdrawPublishedMotor } from "../motor-publication-withdrawal/motor-publication-withdrawal";
import { withdrawPublishedPropeller } from "../propeller-publication-withdrawal/propeller-publication-withdrawal";
import { ComponentPublicationWithdrawalRegistryError } from "./component-publication-withdrawal-registry-errors";
import {
  COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY,
  getComponentPublicationWithdrawalDefinition,
  requireAvailableComponentPublicationWithdrawalDefinition,
  resolveComponentPublicationWithdrawalDefinition,
} from "./component-publication-withdrawal-registry";

const withdrawalMocks = vi.hoisted(() => ({
  battery: vi.fn(),
  esc: vi.fn(),
  flightController: vi.fn(),
  frame: vi.fn(),
  motor: vi.fn(),
  propeller: vi.fn(),
}));

vi.mock("../battery-publication-withdrawal/battery-publication-withdrawal", () => ({
  withdrawPublishedBattery: withdrawalMocks.battery,
}));
vi.mock("../esc-publication-withdrawal/esc-publication-withdrawal", () => ({
  withdrawPublishedEsc: withdrawalMocks.esc,
}));
vi.mock(
  "../flight-controller-publication-withdrawal/flight-controller-publication-withdrawal",
  () => ({
    withdrawPublishedFlightController: withdrawalMocks.flightController,
  }),
);
vi.mock("../frame-publication-withdrawal/frame-publication-withdrawal", () => ({
  withdrawPublishedFrame: withdrawalMocks.frame,
}));
vi.mock("../motor-publication-withdrawal/motor-publication-withdrawal", () => ({
  withdrawPublishedMotor: withdrawalMocks.motor,
}));
vi.mock(
  "../propeller-publication-withdrawal/propeller-publication-withdrawal",
  () => ({
    withdrawPublishedPropeller: withdrawalMocks.propeller,
  }),
);

const availableCategories = [
  "frame",
  "propeller",
  "motor",
  "battery",
  "esc",
  "flight-controller",
] as const;
const unavailableCategories = [
  "radio-receiver",
  "video-transmitter",
  "gps-module",
  "buzzer",
  "fpv-camera",
  "video-antenna",
  "digital-vtx-system",
] as const;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("component publication withdrawal registry", () => {
  it("contains exactly the thirteen canonical keys", () => {
    const keys = Object.keys(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY);

    expect(keys).toHaveLength(13);
    expect(new Set(keys)).toEqual(new Set(BUILDER_COMPONENT_ROUTE_SLUGS));
  });

  it("uses the canonical category order", () => {
    expect(Object.keys(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY)).toEqual(
      BUILDER_COMPONENT_ROUTE_SLUGS,
    );
  });

  it("repeats each registry key in its category", () => {
    for (const category of BUILDER_COMPONENT_ROUTE_SLUGS) {
      expect(
        COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY[category].category,
      ).toBe(category);
    }
  });

  it("is frozen at the top level", () => {
    expect(Object.isFrozen(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY)).toBe(
      true,
    );
  });

  it("declares exactly the six implemented categories available", () => {
    expect(
      Object.values(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY)
        .filter((definition) => definition.status === "available")
        .map((definition) => definition.category),
    ).toEqual(availableCategories);
  });

  it("declares exactly the other six categories unavailable", () => {
    expect(
      Object.values(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY)
        .filter((definition) => definition.status === "unavailable")
        .map((definition) => definition.category),
    ).toEqual(unavailableCategories);
  });

  it("stores the exact historical withdrawal wrappers", () => {
    expect(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.battery.withdraw).toBe(
      withdrawPublishedBattery,
    );
    expect(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.esc.withdraw).toBe(
      withdrawPublishedEsc,
    );
    expect(
      COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY["flight-controller"].withdraw,
    ).toBe(withdrawPublishedFlightController);
    expect(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.frame.withdraw).toBe(
      withdrawPublishedFrame,
    );
    expect(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.motor.withdraw).toBe(
      withdrawPublishedMotor,
    );
    expect(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY.propeller.withdraw).toBe(
      withdrawPublishedPropeller,
    );
  });

  it("does not expose withdraw on unavailable definitions", () => {
    for (const category of unavailableCategories) {
      expect(
        "withdraw" in COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY[category],
      ).toBe(false);
    }
  });

  it("resolves each available definition by exact identity", () => {
    for (const category of availableCategories) {
      expect(getComponentPublicationWithdrawalDefinition(category)).toBe(
        COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY[category],
      );
      expect(resolveComponentPublicationWithdrawalDefinition(category)).toBe(
        COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY[category],
      );
      expect(
        requireAvailableComponentPublicationWithdrawalDefinition(category),
      ).toBe(COMPONENT_PUBLICATION_WITHDRAWAL_REGISTRY[category]);
    }
  });

  it("rejects every unavailable category", () => {
    for (const category of unavailableCategories) {
      expect(() =>
        requireAvailableComponentPublicationWithdrawalDefinition(category),
      ).toThrowError(
        new ComponentPublicationWithdrawalRegistryError(
          "withdrawal-unavailable",
          "Retrait indisponible pour cette catégorie.",
        ),
      );
    }
  });

  it("rejects invalid runtime values without exposing payloads", () => {
    const unsafe = "postgres://user:secret@remote.example/frame";
    const nominalError = new ComponentPublicationWithdrawalRegistryError(
      "invalid-category",
      "Catégorie de retrait invalide.",
    );
    const spoofedError = Object.assign(new Error("unsafe spoofed error"), {
      name: "ComponentPublicationWithdrawalRegistryError",
      code: "invalid-category",
    });

    expect(nominalError).toBeInstanceOf(ComponentPublicationDomainError);
    expect(nominalError).toBeInstanceOf(
      ComponentPublicationWithdrawalRegistryError,
    );
    expect(spoofedError).not.toBeInstanceOf(
      ComponentPublicationWithdrawalRegistryError,
    );

    for (const value of [unsafe, null, 42, {}, []]) {
      try {
        resolveComponentPublicationWithdrawalDefinition(value);
        throw new Error("Expected invalid withdrawal category.");
      } catch (error) {
        expect(error).toBeInstanceOf(
          ComponentPublicationWithdrawalRegistryError,
        );
        expect(error).toMatchObject({ code: "invalid-category" });
        expect((error as Error).message).not.toContain(unsafe);
      }
    }
  });

  it("never calls a wrapper while resolving definitions", () => {
    for (const category of availableCategories) {
      requireAvailableComponentPublicationWithdrawalDefinition(category);
    }

    expect(withdrawalMocks.frame).not.toHaveBeenCalled();
    expect(withdrawalMocks.motor).not.toHaveBeenCalled();
    expect(withdrawalMocks.propeller).not.toHaveBeenCalled();
    expect(withdrawalMocks.battery).not.toHaveBeenCalled();
    expect(withdrawalMocks.esc).not.toHaveBeenCalled();
    expect(withdrawalMocks.flightController).not.toHaveBeenCalled();
  });
});
