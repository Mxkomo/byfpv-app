import type {
  BatterySpecs,
  EscSpecs,
  ExtractedSpecValue,
  FcEscStackSpecs,
  FlightControllerSpecs,
  FrameSpecs,
  MotorSpecs,
  PropellerSpecs,
} from "../product-spec-extraction/product-spec-types";
import type {
  ProviderProductStructuredSpecSourceCategory,
  ProviderProductStructuredSpecSourceDraft,
} from "./provider-product-structured-spec-source-types";

const EVIDENCE = "Valeur confirmée dans la source structurée privée ByFPV.";

function confirmed<T>(value: T): ExtractedSpecValue<T> {
  return { value, confidence: "high", evidence: EVIDENCE };
}

function confirmedWhenDefined<T>(value: T | undefined) {
  return value === undefined ? undefined : confirmed(value);
}

export type ProviderProductStructuredSpecExtractionMap = Readonly<{
  "fc-esc-stack": FcEscStackSpecs;
  "flight-controller": FlightControllerSpecs;
  esc: EscSpecs;
  motor: MotorSpecs;
  frame: FrameSpecs;
  battery: BatterySpecs;
  propeller: PropellerSpecs;
}>;

export type ProviderProductStructuredSpecExtraction<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
> = ProviderProductStructuredSpecExtractionMap[TCategory];

export function structuredSourceToExtractionSpecs<
  TCategory extends ProviderProductStructuredSpecSourceCategory,
>(
  category: TCategory,
  draft: ProviderProductStructuredSpecSourceDraft<TCategory>,
): ProviderProductStructuredSpecExtraction<TCategory> {
  switch (category) {
    case "propeller": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"propeller">;
      return {
        diameterIn: confirmed(specs.diameter_inches),
        pitchIn: confirmed(specs.pitch_inches),
        bladeCount: confirmed(specs.blade_count),
        shaftHoleMm: confirmed(specs.shaft_hole_mm),
        hubThicknessMm: confirmed(specs.hub_thickness_mm),
        material: confirmed(specs.material),
        mountType: confirmed(specs.mount_type),
        propellerWeightGrams: confirmed(specs.propeller_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "battery": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"battery">;
      const chemistry = specs.chemistry.toLowerCase();
      return {
        chemistry:
          chemistry === "lipo" || chemistry === "lihv"
            ? confirmed(chemistry)
            : undefined,
        chemistryText: confirmed(specs.chemistry),
        cellCount: confirmed(specs.cell_count),
        capacityMah: confirmed(specs.capacity_mah),
        continuousDischargeC: confirmed(specs.continuous_discharge_c),
        burstDischargeC: confirmed(specs.burst_discharge_c),
        connectorType: confirmed(specs.connector_type),
        batteryWeightGrams: confirmed(specs.battery_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "frame": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"frame">;
      return {
        wheelbaseMm: confirmed(specs.wheelbase_mm),
        supportedPropSizeIn: confirmed(specs.max_prop_size_inches),
        motorMountPatternsMm: confirmed(specs.motor_mount_patterns_mm),
        stackMountPatternsMm: confirmed(specs.stack_mount_patterns_mm),
        cameraWidthsMm: confirmed(specs.camera_widths_mm),
        frameWeightGrams: confirmed(specs.frame_weight_grams),
        frameFormat: confirmed(specs.frame_format),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "motor": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"motor">;
      return {
        statorDiameterMm: confirmedWhenDefined(specs.stator_width_mm),
        statorHeightMm: confirmedWhenDefined(specs.stator_height_mm),
        kv: confirmedWhenDefined(specs.kv),
        mountPatternMm: confirmedWhenDefined(specs.mount_pattern_mm),
        propellerMountType: confirmedWhenDefined(specs.propeller_mount_type),
        shaftDiameterMm: confirmedWhenDefined(specs.shaft_diameter_mm),
        motorWeightGrams: confirmedWhenDefined(specs.motor_weight_grams),
        inputCellMin: confirmedWhenDefined(specs.min_battery_cells),
        inputCellMax: confirmedWhenDefined(specs.max_battery_cells),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "esc": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"esc">;
      const normalizedType = specs.esc_type.toLowerCase().replaceAll("-", "");
      return {
        architecture:
          normalizedType === "single" || normalizedType === "4in1"
            ? confirmed(normalizedType)
            : undefined,
        escType: confirmed(specs.esc_type),
        motorOutputCount: confirmed(specs.motor_output_count),
        continuousCurrentA: confirmed(specs.continuous_current_amps),
        burstCurrentA: confirmed(specs.burst_current_amps),
        inputCellMin: confirmed(specs.min_battery_cells),
        inputCellMax: confirmed(specs.max_battery_cells),
        mountPatternMm: confirmed(specs.mount_pattern_mm),
        firmware: confirmed(specs.firmware),
        powerConnectorType: confirmed(specs.power_connector_type),
        escWeightGrams: confirmed(specs.esc_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "flight-controller": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"flight-controller">;
      return {
        controllerType: confirmed(specs.controller_type),
        mcuText: confirmed(specs.mcu),
        gyroText: confirmed(specs.gyro),
        uartCount: confirmed(specs.uart_count),
        motorOutputCount: confirmed(specs.motor_output_count),
        inputCellMin: confirmed(specs.min_battery_cells),
        inputCellMax: confirmed(specs.max_battery_cells),
        mountPatternMmText: confirmed(specs.mount_pattern_mm),
        firmware: confirmed(specs.firmware),
        hasOsd: confirmed(specs.has_osd),
        blackboxStorageMb: confirmed(specs.blackbox_storage_mb),
        hasBarometer: confirmed(specs.has_barometer),
        fcWeightGrams: confirmed(specs.fc_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "fc-esc-stack":
      return draft as ProviderProductStructuredSpecExtraction<TCategory>;
  }
}
