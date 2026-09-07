import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import type { BuzzerSpecifications } from "../../features/catalog/buzzer-specifications";
import type { DigitalVtxSystemSpecifications } from "../../features/catalog/digital-vtx-system-specifications";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type { FpvCameraSpecifications } from "../../features/catalog/fpv-camera-specifications";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type { GpsModuleSpecifications } from "../../features/catalog/gps-module-specifications";
import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import type { PropellerSpecifications } from "../../features/catalog/propeller-specifications";
import type { RadioReceiverSpecifications } from "../../features/catalog/radio-receiver-specifications";
import type { VideoAntennaSpecifications } from "../../features/catalog/video-antenna-specifications";
import type { VideoTransmitterSpecifications } from "../../features/catalog/video-transmitter-specifications";
import type { ZodType } from "zod";
import type { publishBatteryProviderProduct } from "../battery-publication";
import type {
  BatteryPublicationRepository,
  PublishBatteryProviderProductInput,
  PublishBatteryProviderProductResult,
} from "../battery-publication";
import type { publishFpvCameraProviderProduct } from "../fpv-camera-publication";
import type {
  FpvCameraPublicationRepository,
  PublishFpvCameraProviderProductInput,
  PublishFpvCameraProviderProductResult,
} from "../fpv-camera-publication";
import type { publishVideoTransmitterProviderProduct } from "../generic-component-publication-configs/video-transmitter-publication";
import type {
  PublishVideoTransmitterProviderProductInput,
  PublishVideoTransmitterProviderProductResult,
  VideoTransmitterPublicationRepository,
} from "../generic-component-publication-configs/video-transmitter-publication";
import type { publishVideoAntennaProviderProduct } from "../generic-component-publication-configs/video-antenna-publication";
import type {
  PublishVideoAntennaProviderProductInput,
  PublishVideoAntennaProviderProductResult,
  VideoAntennaPublicationRepository,
} from "../generic-component-publication-configs/video-antenna-publication";
import type { publishDigitalVtxSystemProviderProduct } from "../generic-component-publication-configs/digital-vtx-system-publication";
import type {
  PublishDigitalVtxSystemProviderProductInput,
  PublishDigitalVtxSystemProviderProductResult,
  DigitalVtxSystemPublicationRepository,
} from "../generic-component-publication-configs/digital-vtx-system-publication";
import type { publishRadioReceiverProviderProduct } from "../generic-component-publication-configs/radio-receiver-publication";
import type {
  PublishRadioReceiverProviderProductInput,
  PublishRadioReceiverProviderProductResult,
  RadioReceiverPublicationRepository,
} from "../generic-component-publication-configs/radio-receiver-publication";
import type { publishGpsModuleProviderProduct } from "../generic-component-publication-configs/gps-module-publication";
import type {
  PublishGpsModuleProviderProductInput,
  PublishGpsModuleProviderProductResult,
  GpsModulePublicationRepository,
} from "../generic-component-publication-configs/gps-module-publication";
import type { publishBuzzerProviderProduct } from "../generic-component-publication-configs/buzzer-publication";
import type {
  PublishBuzzerProviderProductInput,
  PublishBuzzerProviderProductResult,
  BuzzerPublicationRepository,
} from "../generic-component-publication-configs/buzzer-publication";
import type {
  EscPublicationRepository,
  PublishEscProviderProductInput,
  PublishEscProviderProductResult,
  publishEscProviderProduct,
} from "../esc-publication";
import type {
  FlightControllerPublicationRepository,
  PublishFlightControllerProviderProductInput,
  PublishFlightControllerProviderProductResult,
  publishFlightControllerProviderProduct,
} from "../flight-controller-publication";
import type { publishFrameProviderProduct } from "../frame-publication/frame-publication";
import type {
  FramePublicationRepository,
  PublishFrameProviderProductInput,
  PublishFrameProviderProductResult,
} from "../frame-publication/frame-publication-types";
import type { publishMotorProviderProduct } from "../motor-publication/motor-publication";
import type {
  MotorPublicationRepository,
  PublishMotorProviderProductInput,
  PublishMotorProviderProductResult,
} from "../motor-publication/motor-publication-types";
import type { publishPropellerProviderProduct } from "../propeller-publication/propeller-publication";
import type {
  PropellerPublicationRepository,
  PublishPropellerProviderProductInput,
  PublishPropellerProviderProductResult,
} from "../propeller-publication/propeller-publication-types";

export type ComponentSpecificationContracts = {
  frame: FrameSpecifications;
  propeller: PropellerSpecifications;
  motor: MotorSpecifications;
  battery: BatterySpecifications;
  esc: EscSpecifications;
  "flight-controller": FlightControllerSpecifications;
  "radio-receiver": RadioReceiverSpecifications;
  "video-transmitter": VideoTransmitterSpecifications;
  "gps-module": GpsModuleSpecifications;
  buzzer: BuzzerSpecifications;
  "fpv-camera": FpvCameraSpecifications;
  "video-antenna": VideoAntennaSpecifications;
  "digital-vtx-system": DigitalVtxSystemSpecifications;
};

export type AvailableComponentPublicationContracts = {
  battery: {
    specifications: BatterySpecifications;
    input: PublishBatteryProviderProductInput;
    result: PublishBatteryProviderProductResult;
    repository: BatteryPublicationRepository;
    publish: typeof publishBatteryProviderProduct;
  };
  esc: {
    specifications: EscSpecifications;
    input: PublishEscProviderProductInput;
    result: PublishEscProviderProductResult;
    repository: EscPublicationRepository;
    publish: typeof publishEscProviderProduct;
  };
  "flight-controller": {
    specifications: FlightControllerSpecifications;
    input: PublishFlightControllerProviderProductInput;
    result: PublishFlightControllerProviderProductResult;
    repository: FlightControllerPublicationRepository;
    publish: typeof publishFlightControllerProviderProduct;
  };
  propeller: {
    specifications: PropellerSpecifications;
    input: PublishPropellerProviderProductInput;
    result: PublishPropellerProviderProductResult;
    repository: PropellerPublicationRepository;
    publish: typeof publishPropellerProviderProduct;
  };
  motor: {
    specifications: MotorSpecifications;
    input: PublishMotorProviderProductInput;
    result: PublishMotorProviderProductResult;
    repository: MotorPublicationRepository;
    publish: typeof publishMotorProviderProduct;
  };
  frame: {
    specifications: FrameSpecifications;
    input: PublishFrameProviderProductInput;
    result: PublishFrameProviderProductResult;
    repository: FramePublicationRepository;
    publish: typeof publishFrameProviderProduct;
  };
  "fpv-camera": {
    specifications: FpvCameraSpecifications;
    input: PublishFpvCameraProviderProductInput;
    result: PublishFpvCameraProviderProductResult;
    repository: FpvCameraPublicationRepository;
    publish: typeof publishFpvCameraProviderProduct;
  };
  "video-transmitter": {
    specifications: VideoTransmitterSpecifications;
    input: PublishVideoTransmitterProviderProductInput;
    result: PublishVideoTransmitterProviderProductResult;
    repository: VideoTransmitterPublicationRepository;
    publish: typeof publishVideoTransmitterProviderProduct;
  };
  "video-antenna": {
    specifications: VideoAntennaSpecifications;
    input: PublishVideoAntennaProviderProductInput;
    result: PublishVideoAntennaProviderProductResult;
    repository: VideoAntennaPublicationRepository;
    publish: typeof publishVideoAntennaProviderProduct;
  };
  "radio-receiver": {
    specifications: RadioReceiverSpecifications;
    input: PublishRadioReceiverProviderProductInput;
    result: PublishRadioReceiverProviderProductResult;
    repository: RadioReceiverPublicationRepository;
    publish: typeof publishRadioReceiverProviderProduct;
  };
  "gps-module": {
    specifications: GpsModuleSpecifications;
    input: PublishGpsModuleProviderProductInput;
    result: PublishGpsModuleProviderProductResult;
    repository: GpsModulePublicationRepository;
    publish: typeof publishGpsModuleProviderProduct;
  };
  buzzer: {
    specifications: BuzzerSpecifications;
    input: PublishBuzzerProviderProductInput;
    result: PublishBuzzerProviderProductResult;
    repository: BuzzerPublicationRepository;
    publish: typeof publishBuzzerProviderProduct;
  };
  "digital-vtx-system": {
    specifications: DigitalVtxSystemSpecifications;
    input: PublishDigitalVtxSystemProviderProductInput;
    result: PublishDigitalVtxSystemProviderProductResult;
    repository: DigitalVtxSystemPublicationRepository;
    publish: typeof publishDigitalVtxSystemProviderProduct;
  };
};

export type AvailableComponentPublicationCategory =
  keyof AvailableComponentPublicationContracts;

export type UnavailableComponentPublicationCategory = Exclude<
  BuilderComponentRouteSlug,
  AvailableComponentPublicationCategory
>;

export type AvailableComponentPublicationCategoryDefinition<
  K extends AvailableComponentPublicationCategory,
> = Readonly<{
  status: "available";
  category: K;
  specificationsSchema: ZodType<
    AvailableComponentPublicationContracts[K]["specifications"]
  >;
  publish: AvailableComponentPublicationContracts[K]["publish"];
}>;

export type UnavailableComponentPublicationCategoryDefinition<
  K extends UnavailableComponentPublicationCategory,
> = Readonly<{
  status: "unavailable";
  category: K;
  specificationsSchema: ZodType<ComponentSpecificationContracts[K]>;
  reason: "publication-not-implemented";
}>;

export type ComponentPublicationCategoryRegistry = {
  readonly [K in BuilderComponentRouteSlug]:
    K extends AvailableComponentPublicationCategory
      ? AvailableComponentPublicationCategoryDefinition<K>
      : K extends UnavailableComponentPublicationCategory
        ? UnavailableComponentPublicationCategoryDefinition<K>
        : never;
};

export type ComponentPublicationCategoryDefinition =
  ComponentPublicationCategoryRegistry[BuilderComponentRouteSlug];

export type AnyAvailableComponentPublicationCategoryDefinition = {
  [K in AvailableComponentPublicationCategory]:
    AvailableComponentPublicationCategoryDefinition<K>;
}[AvailableComponentPublicationCategory];
