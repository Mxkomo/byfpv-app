import { describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import { BatterySpecificationsSchema } from "../../features/catalog/battery-specifications";
import { BuzzerSpecificationsSchema } from "../../features/catalog/buzzer-specifications";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import { FpvCameraSpecificationsSchema } from "../../features/catalog/fpv-camera-specifications";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import { GpsModuleSpecificationsSchema } from "../../features/catalog/gps-module-specifications";
import { MotorSpecificationsSchema } from "../../features/catalog/motor-specifications";
import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import { RadioReceiverSpecificationsSchema } from "../../features/catalog/radio-receiver-specifications";
import { VideoAntennaSpecificationsSchema } from "../../features/catalog/video-antenna-specifications";
import { DigitalVtxSystemSpecificationsSchema } from "../../features/catalog/digital-vtx-system-specifications";
import { VideoTransmitterSpecificationsSchema } from "../../features/catalog/video-transmitter-specifications";
import { ComponentPublicationDomainError } from "../component-publication/component-publication-errors";
import type {
  BatteryPublicationRepository,
  PublishBatteryProviderProductInput,
  PublishBatteryProviderProductResult,
} from "../battery-publication";
import {
  publishBatteryProviderProduct,
} from "../battery-publication/battery-publication";
import type {
  EscPublicationRepository,
  PublishEscProviderProductInput,
  PublishEscProviderProductResult,
} from "../esc-publication";
import { publishEscProviderProduct } from "../esc-publication/esc-publication";
import type {
  FlightControllerPublicationRepository,
  PublishFlightControllerProviderProductInput,
  PublishFlightControllerProviderProductResult,
} from "../flight-controller-publication";
import { publishFlightControllerProviderProduct } from "../flight-controller-publication/flight-controller-publication";
import type {
  FpvCameraPublicationRepository,
  PublishFpvCameraProviderProductInput,
  PublishFpvCameraProviderProductResult,
} from "../fpv-camera-publication";
import { publishFpvCameraProviderProduct } from "../fpv-camera-publication/fpv-camera-publication";
import type {
  PublishVideoTransmitterProviderProductInput,
  PublishVideoTransmitterProviderProductResult,
  VideoTransmitterPublicationRepository,
} from "../generic-component-publication-configs/video-transmitter-publication";
import { publishVideoTransmitterProviderProduct } from "../generic-component-publication-configs/video-transmitter-publication";
import type {
  PublishVideoAntennaProviderProductInput,
  PublishVideoAntennaProviderProductResult,
  VideoAntennaPublicationRepository,
} from "../generic-component-publication-configs/video-antenna-publication";
import { publishVideoAntennaProviderProduct } from "../generic-component-publication-configs/video-antenna-publication";
import type {
  PublishDigitalVtxSystemProviderProductInput,
  PublishDigitalVtxSystemProviderProductResult,
  DigitalVtxSystemPublicationRepository,
} from "../generic-component-publication-configs/digital-vtx-system-publication";
import { publishDigitalVtxSystemProviderProduct } from "../generic-component-publication-configs/digital-vtx-system-publication";
import type {
  PublishRadioReceiverProviderProductInput,
  PublishRadioReceiverProviderProductResult,
  RadioReceiverPublicationRepository,
} from "../generic-component-publication-configs/radio-receiver-publication";
import { publishRadioReceiverProviderProduct } from "../generic-component-publication-configs/radio-receiver-publication";
import type {
  PublishGpsModuleProviderProductInput,
  PublishGpsModuleProviderProductResult,
  GpsModulePublicationRepository,
} from "../generic-component-publication-configs/gps-module-publication";
import { publishGpsModuleProviderProduct } from "../generic-component-publication-configs/gps-module-publication";
import type {
  PublishBuzzerProviderProductInput,
  PublishBuzzerProviderProductResult,
  BuzzerPublicationRepository,
} from "../generic-component-publication-configs/buzzer-publication";
import { publishBuzzerProviderProduct } from "../generic-component-publication-configs/buzzer-publication";
import { publishFrameProviderProduct } from "../frame-publication/frame-publication";
import type {
  FramePublicationRepository,
  PublishFrameProviderProductInput,
  PublishFrameProviderProductResult,
} from "../frame-publication/frame-publication-types";
import { publishMotorProviderProduct } from "../motor-publication/motor-publication";
import type {
  MotorPublicationRepository,
  PublishMotorProviderProductInput,
  PublishMotorProviderProductResult,
} from "../motor-publication/motor-publication-types";
import { publishPropellerProviderProduct } from "../propeller-publication/propeller-publication";
import type {
  PropellerPublicationRepository,
  PublishPropellerProviderProductInput,
  PublishPropellerProviderProductResult,
} from "../propeller-publication/propeller-publication-types";
import { ComponentPublicationRegistryError } from "./component-publication-registry-errors";
import {
  COMPONENT_PUBLICATION_CATEGORY_REGISTRY,
  getComponentPublicationCategoryDefinition,
  requireAvailableComponentPublicationCategoryDefinition,
  resolveComponentPublicationCategoryDefinition,
} from "./component-publication-registry";
import type {
  AvailableComponentPublicationCategory,
  AvailableComponentPublicationContracts,
  ComponentSpecificationContracts,
} from "./component-publication-registry-types";

const publisherMocks = vi.hoisted(() => ({
  battery: vi.fn(),
  fpvCamera: vi.fn(),
  videoTransmitter: vi.fn(),
  videoAntenna: vi.fn(),
  digitalVtxSystem: vi.fn(),
  radioReceiver: vi.fn(),
  gpsModule: vi.fn(),
  buzzer: vi.fn(),
  esc: vi.fn(),
  flightController: vi.fn(),
  frame: vi.fn(),
  motor: vi.fn(),
  propeller: vi.fn(),
}));

vi.mock("../battery-publication/battery-publication", () => ({
  publishBatteryProviderProduct: publisherMocks.battery,
}));
vi.mock("../fpv-camera-publication/fpv-camera-publication", () => ({
  publishFpvCameraProviderProduct: publisherMocks.fpvCamera,
}));
vi.mock("../generic-component-publication-configs/video-transmitter-publication", () => ({
  publishVideoTransmitterProviderProduct: publisherMocks.videoTransmitter,
}));
vi.mock("../generic-component-publication-configs/video-antenna-publication", () => ({
  publishVideoAntennaProviderProduct: publisherMocks.videoAntenna,
}));
vi.mock("../generic-component-publication-configs/digital-vtx-system-publication", () => ({
  publishDigitalVtxSystemProviderProduct: publisherMocks.digitalVtxSystem,
}));
vi.mock("../generic-component-publication-configs/radio-receiver-publication", () => ({
  publishRadioReceiverProviderProduct: publisherMocks.radioReceiver,
}));
vi.mock("../generic-component-publication-configs/gps-module-publication", () => ({
  publishGpsModuleProviderProduct: publisherMocks.gpsModule,
}));
vi.mock("../generic-component-publication-configs/buzzer-publication", () => ({
  publishBuzzerProviderProduct: publisherMocks.buzzer,
}));
vi.mock("../esc-publication/esc-publication", () => ({
  publishEscProviderProduct: publisherMocks.esc,
}));
vi.mock("../flight-controller-publication/flight-controller-publication", () => ({
  publishFlightControllerProviderProduct: publisherMocks.flightController,
}));
vi.mock("../frame-publication/frame-publication", () => ({
  publishFrameProviderProduct: publisherMocks.frame,
}));
vi.mock("../motor-publication/motor-publication", () => ({
  publishMotorProviderProduct: publisherMocks.motor,
}));
vi.mock("../propeller-publication/propeller-publication", () => ({
  publishPropellerProviderProduct: publisherMocks.propeller,
}));

const availableCategories = [
  "frame",
  "propeller",
  "motor",
  "battery",
  "esc",
  "flight-controller",
  "radio-receiver",
  "video-transmitter",
  "gps-module",
  "buzzer",
  "fpv-camera",
  "video-antenna",
  "digital-vtx-system",
] as const satisfies readonly AvailableComponentPublicationCategory[];

const specificationSchemas = {
  frame: FrameSpecificationsSchema,
  propeller: PropellerSpecificationsSchema,
  motor: MotorSpecificationsSchema,
  battery: BatterySpecificationsSchema,
  esc: EscSpecificationsSchema,
  "flight-controller": FlightControllerSpecificationsSchema,
  "radio-receiver": RadioReceiverSpecificationsSchema,
  "video-transmitter": VideoTransmitterSpecificationsSchema,
  "gps-module": GpsModuleSpecificationsSchema,
  buzzer: BuzzerSpecificationsSchema,
  "fpv-camera": FpvCameraSpecificationsSchema,
  "video-antenna": VideoAntennaSpecificationsSchema,
  "digital-vtx-system": DigitalVtxSystemSpecificationsSchema,
} as const;

describe("component publication category registry structure", () => {
  it("contains exactly the thirteen canonical keys in canonical order", () => {
    expect(Object.keys(COMPONENT_PUBLICATION_CATEGORY_REGISTRY)).toEqual(
      BUILDER_COMPONENT_ROUTE_SLUGS,
    );
  });

  it("repeats each registry key exactly in its category discriminator", () => {
    for (const category of BUILDER_COMPONENT_ROUTE_SLUGS) {
      expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY[category].category).toBe(
        category,
      );
    }
  });

  it("freezes the registry at the top level", () => {
    expect(Object.isFrozen(COMPONENT_PUBLICATION_CATEGORY_REGISTRY)).toBe(true);
  });

  it("marks every canonical category as available", () => {
    const actual = BUILDER_COMPONENT_ROUTE_SLUGS.filter(
      (category) =>
        COMPONENT_PUBLICATION_CATEGORY_REGISTRY[category].status ===
        "available",
    );

    expect(actual).toEqual(availableCategories);
  });

  it("does not duplicate categories across registry values", () => {
    const categories = Object.values(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY,
    ).map((definition) => definition.category);

    expect(new Set(categories).size).toBe(BUILDER_COMPONENT_ROUTE_SLUGS.length);
  });

  it("covers exactly all builder slugs in the specification contract map", () => {
    type MissingCategory = Exclude<
      BuilderComponentRouteSlug,
      keyof ComponentSpecificationContracts
    >;
    type ExtraCategory = Exclude<
      keyof ComponentSpecificationContracts,
      BuilderComponentRouteSlug
    >;

    expectTypeOf<MissingCategory>().toEqualTypeOf<never>();
    expectTypeOf<ExtraCategory>().toEqualTypeOf<never>();
  });

  it("references the exact public specification schema for every category", () => {
    for (const category of BUILDER_COMPONENT_ROUTE_SLUGS) {
      expect(
        COMPONENT_PUBLICATION_CATEGORY_REGISTRY[category].specificationsSchema,
      ).toBe(specificationSchemas[category]);
    }
  });
});

describe("available component publication contracts", () => {
  it("references the exact battery publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["battery"];

    expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY.battery.publish).toBe(
      publishBatteryProviderProduct,
    );
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishBatteryProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishBatteryProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<BatteryPublicationRepository>();
  });

  it("references the exact fpv-camera publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["fpv-camera"];

    expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY["fpv-camera"].publish).toBe(
      publishFpvCameraProviderProduct,
    );
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishFpvCameraProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishFpvCameraProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<FpvCameraPublicationRepository>();
  });

  it("references the exact video-transmitter publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["video-transmitter"];

    expect(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY["video-transmitter"].publish,
    ).toBe(publishVideoTransmitterProviderProduct);
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishVideoTransmitterProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishVideoTransmitterProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<VideoTransmitterPublicationRepository>();
  });

  it("references the exact video-antenna publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["video-antenna"];

    expect(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY["video-antenna"].publish,
    ).toBe(publishVideoAntennaProviderProduct);
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishVideoAntennaProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishVideoAntennaProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<VideoAntennaPublicationRepository>();
  });

  it("references the exact digital-vtx-system publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["digital-vtx-system"];

    expect(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY["digital-vtx-system"].publish,
    ).toBe(publishDigitalVtxSystemProviderProduct);
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishDigitalVtxSystemProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishDigitalVtxSystemProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<DigitalVtxSystemPublicationRepository>();
  });

  it("references the exact radio-receiver publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["radio-receiver"];

    expect(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY["radio-receiver"].publish,
    ).toBe(publishRadioReceiverProviderProduct);
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishRadioReceiverProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishRadioReceiverProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<RadioReceiverPublicationRepository>();
  });

  it("references the exact gps-module publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["gps-module"];

    expect(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY["gps-module"].publish,
    ).toBe(publishGpsModuleProviderProduct);
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishGpsModuleProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishGpsModuleProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<GpsModulePublicationRepository>();
  });

  it("references the exact buzzer publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["buzzer"];

    expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY.buzzer.publish).toBe(
      publishBuzzerProviderProduct,
    );
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishBuzzerProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishBuzzerProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<BuzzerPublicationRepository>();
  });

  it("references the exact esc publisher and correlated contracts", () => {
    type Contract = AvailableComponentPublicationContracts["esc"];

    expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY.esc.publish).toBe(
      publishEscProviderProduct,
    );
    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishEscProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishEscProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<EscPublicationRepository>();
  });

  it("references the exact flight controller publisher and contracts", () => {
    type Contract =
      AvailableComponentPublicationContracts["flight-controller"];

    expect(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY["flight-controller"].publish,
    ).toBe(publishFlightControllerProviderProduct);
    expectTypeOf<Contract["input"]>().toEqualTypeOf<
      PublishFlightControllerProviderProductInput
    >();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<
      PublishFlightControllerProviderProductResult
    >();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<
      FlightControllerPublicationRepository
    >();
  });

  it("references the exact historical propeller publisher", () => {
    expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY.propeller.publish).toBe(
      publishPropellerProviderProduct,
    );
  });

  it("references the exact historical motor publisher", () => {
    expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY.motor.publish).toBe(
      publishMotorProviderProduct,
    );
  });

  it("references the exact historical frame publisher", () => {
    expect(COMPONENT_PUBLICATION_CATEGORY_REGISTRY.frame.publish).toBe(
      publishFrameProviderProduct,
    );
  });

  it("preserves propeller input, result, and repository types", () => {
    type Contract = AvailableComponentPublicationContracts["propeller"];

    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishPropellerProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishPropellerProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<PropellerPublicationRepository>();
    expectTypeOf<Contract["publish"]>().toEqualTypeOf<
      typeof publishPropellerProviderProduct
    >();
  });

  it("preserves motor input, result, and repository types", () => {
    type Contract = AvailableComponentPublicationContracts["motor"];

    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishMotorProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishMotorProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<MotorPublicationRepository>();
    expectTypeOf<Contract["publish"]>().toEqualTypeOf<
      typeof publishMotorProviderProduct
    >();
  });

  it("preserves frame input, result, and repository types", () => {
    type Contract = AvailableComponentPublicationContracts["frame"];

    expectTypeOf<Contract["input"]>().toEqualTypeOf<PublishFrameProviderProductInput>();
    expectTypeOf<Contract["result"]>().toEqualTypeOf<PublishFrameProviderProductResult>();
    expectTypeOf<Contract["repository"]>().toEqualTypeOf<FramePublicationRepository>();
    expectTypeOf<Contract["publish"]>().toEqualTypeOf<
      typeof publishFrameProviderProduct
    >();
  });
});

describe("component publication category resolution", () => {
  it("returns the exact frame definition through the typed accessor", () => {
    expect(getComponentPublicationCategoryDefinition("frame")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.frame,
    );
  });

  it("returns the exact motor definition through the typed accessor", () => {
    expect(getComponentPublicationCategoryDefinition("motor")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.motor,
    );
  });

  it("resolves an available canonical category at runtime", () => {
    expect(resolveComponentPublicationCategoryDefinition("propeller")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.propeller,
    );
  });

  it("resolves the available battery category at runtime", () => {
    expect(resolveComponentPublicationCategoryDefinition("battery")).toBe(
      COMPONENT_PUBLICATION_CATEGORY_REGISTRY.battery,
    );
  });

  it("rejects an arbitrary string without exposing its value", () => {
    const unsafeValue = "postgres://user:secret@remote.example/not-a-category";

    expect(() =>
      resolveComponentPublicationCategoryDefinition(unsafeValue),
    ).toThrowError(
      new ComponentPublicationRegistryError(
        "invalid-category",
        "Categorie de publication invalide.",
      ),
    );

    try {
      resolveComponentPublicationCategoryDefinition(unsafeValue);
    } catch (error) {
      expect(error).toBeInstanceOf(ComponentPublicationRegistryError);
      expect((error as Error).message).not.toContain(unsafeValue);
    }
  });

  it("rejects non-text runtime values", () => {
    for (const value of [null, undefined, 12, {}, []]) {
      expect(() =>
        resolveComponentPublicationCategoryDefinition(value),
      ).toThrowError(
        new ComponentPublicationRegistryError(
          "invalid-category",
          "Categorie de publication invalide.",
        ),
      );
    }
  });
});

describe("component publication category availability", () => {
  it("requires and returns an available definition", () => {
    const definition =
      requireAvailableComponentPublicationCategoryDefinition("frame");

    expect(definition).toBe(COMPONENT_PUBLICATION_CATEGORY_REGISTRY.frame);
    expect(definition.status).toBe("available");
  });

  it("uses nominal registry errors and rejects a spoofed name and code", () => {
    const error = new ComponentPublicationRegistryError(
      "publication-unavailable",
      "Publication indisponible pour cette categorie.",
    );
    const spoofedError = Object.assign(new Error("unsafe"), {
      name: "ComponentPublicationRegistryError",
      code: "publication-unavailable",
    });

    expect(error).toBeInstanceOf(ComponentPublicationRegistryError);
    expect(error).toBeInstanceOf(ComponentPublicationDomainError);
    expect(spoofedError).not.toBeInstanceOf(ComponentPublicationRegistryError);
    expect(spoofedError).not.toBeInstanceOf(ComponentPublicationDomainError);
  });

  it("never invokes publishers merely by resolving or requiring definitions", () => {
    for (const category of availableCategories) {
      resolveComponentPublicationCategoryDefinition(category);
      requireAvailableComponentPublicationCategoryDefinition(category);
    }

    expect(publisherMocks.frame).not.toHaveBeenCalled();
    expect(publisherMocks.battery).not.toHaveBeenCalled();
    expect(publisherMocks.fpvCamera).not.toHaveBeenCalled();
    expect(publisherMocks.videoTransmitter).not.toHaveBeenCalled();
    expect(publisherMocks.videoAntenna).not.toHaveBeenCalled();
    expect(publisherMocks.radioReceiver).not.toHaveBeenCalled();
    expect(publisherMocks.gpsModule).not.toHaveBeenCalled();
    expect(publisherMocks.buzzer).not.toHaveBeenCalled();
    expect(publisherMocks.esc).not.toHaveBeenCalled();
    expect(publisherMocks.motor).not.toHaveBeenCalled();
    expect(publisherMocks.propeller).not.toHaveBeenCalled();
  });
});
