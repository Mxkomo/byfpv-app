import type {
  BatterySpecs,
  BuzzerSpecs,
  DigitalVtxSystemSpecs,
  EscSpecs,
  ExtractedSpecValue,
  FcEscStackSpecs,
  FlightControllerSpecs,
  FpvCameraSpecs,
  FrameSpecs,
  GpsModuleSpecs,
  MotorSpecs,
  PropellerSpecs,
  RadioReceiverSpecs,
  VideoAntennaSpecs,
  VideoTransmitterSpecs,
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
  "fpv-camera": FpvCameraSpecs;
  "video-transmitter": VideoTransmitterSpecs;
  "video-antenna": VideoAntennaSpecs;
  "radio-receiver": RadioReceiverSpecs;
  "gps-module": GpsModuleSpecs;
  buzzer: BuzzerSpecs;
  "digital-vtx-system": DigitalVtxSystemSpecs;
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
        // Nullable en catalogue (voir
        // docs/propeller-import-blocked-missing-specs.md) : idem mount_type
        // ci-dessous, on omet la clé plutôt que de forcer une valeur
        // invalide.
        pitchIn: confirmedWhenDefined(specs.pitch_inches ?? undefined),
        bladeCount: confirmed(specs.blade_count),
        // Nullable, même raison que pitch_inches ci-dessus.
        shaftHoleMm: confirmedWhenDefined(specs.shaft_hole_mm ?? undefined),
        hubThicknessMm: confirmedWhenDefined(
          specs.hub_thickness_mm ?? undefined,
        ),
        material: confirmed(specs.material),
        // Nullable en catalogue (voir
        // docs/propeller-import-blocked-missing-specs.md) : on omet la clé
        // plutôt que de forcer une valeur invalide (ExtractedSpecValue<T> ne
        // doit jamais contenir null).
        mountType: confirmedWhenDefined(specs.mount_type ?? undefined),
        // Nullable, même raison que shaft_hole_mm ci-dessus.
        propellerWeightGrams: confirmedWhenDefined(
          specs.propeller_weight_grams ?? undefined,
        ),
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
        // Null ("non communiqué") n'est pas représentable par
        // ExtractedNumberSpecSchema (value: number) : on omet la clé plutôt
        // que de forcer une valeur invalide. Ces champs ne sont de toute
        // façon jamais lus depuis l'extraction (voir buildSpecifications
        // dans battery-publication-draft.ts).
        continuousDischargeC: confirmedWhenDefined(
          specs.continuous_discharge_c ?? undefined,
        ),
        burstDischargeC: confirmedWhenDefined(
          specs.burst_discharge_c ?? undefined,
        ),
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
        // Null ("non communiqué") n'est pas représentable par
        // ExtractedSpecValue (value non-null) : on omet la clé plutôt que de
        // forcer une valeur invalide, même raison que le battery ci-dessus.
        cameraWidthsMm: confirmedWhenDefined(specs.camera_widths_mm ?? undefined),
        frameWeightGrams: confirmedWhenDefined(
          specs.frame_weight_grams ?? undefined,
        ),
        frameFormat: confirmedWhenDefined(specs.frame_format ?? undefined),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "motor": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"motor">;
      return {
        statorDiameterMm: confirmedWhenDefined(specs.stator_width_mm),
        statorHeightMm: confirmedWhenDefined(specs.stator_height_mm),
        kv: confirmedWhenDefined(specs.kv),
        mountPatternMm: confirmedWhenDefined(specs.mount_pattern_mm),
        // Nullable en catalogue (aucune source fiable pour le T-Motor Velox
        // V2207 V2 1750KV). Contrairement aux autres champs nullable
        // ci-dessus, `null` est propagé tel quel (pas `?? undefined`) : une
        // fois confirmée par l'humain, la spec doit rester distinguable
        // d'un champ jamais renseigné, car resolveMotorPublicationConfirmed
        // Overrides (motor-publication-source.ts) reconstruit les overrides
        // de publication à partir de cette extraction — omettre la clé
        // ferait perdre la confirmation "absent" lors de la publication.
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
        // Nullable en catalogue (voir esc-specifications.ts) : non
        // documenté par certains fabricants sur leur page officielle — on
        // omet la clé plutôt que de forcer une valeur invalide.
        powerConnectorType: confirmedWhenDefined(
          specs.power_connector_type ?? undefined,
        ),
        escWeightGrams: confirmedWhenDefined(
          specs.esc_weight_grams ?? undefined,
        ),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "flight-controller": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"flight-controller">;
      return {
        controllerType: confirmed(specs.controller_type),
        mcuText: confirmed(specs.mcu),
        gyroText: confirmed(specs.gyro),
        // Nullable en catalogue (voir flight-controller-specifications.ts) :
        // aucune source AliExpress fiable trouvée pour ce champ — on omet
        // la clé plutôt que de forcer une valeur invalide.
        uartCount: confirmedWhenDefined(specs.uart_count ?? undefined),
        motorOutputCount: confirmed(specs.motor_output_count),
        inputCellMin: confirmed(specs.min_battery_cells),
        inputCellMax: confirmed(specs.max_battery_cells),
        mountPatternMmText: confirmed(specs.mount_pattern_mm),
        firmware: confirmed(specs.firmware),
        hasOsd: confirmed(specs.has_osd),
        // Nullable en catalogue : certains FC utilisent un slot microSD
        // amovible plutôt qu'une puce flash de taille fixe — on omet la
        // clé plutôt que de forcer une valeur invalide.
        blackboxStorageMb: confirmedWhenDefined(
          specs.blackbox_storage_mb ?? undefined,
        ),
        hasBarometer: confirmed(specs.has_barometer),
        fcWeightGrams: confirmed(specs.fc_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "fc-esc-stack":
      return draft as ProviderProductStructuredSpecExtraction<TCategory>;
    case "fpv-camera": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"fpv-camera">;
      return {
        videoSystemText: confirmed(specs.video_system),
        cameraType: confirmedWhenDefined(specs.camera_type ?? undefined),
        // Nullable en catalogue (voir docs/fpv-camera-import-blocked-missing-specs.md) :
        // idem camera_type — on omet la clé plutôt que de forcer une valeur
        // invalide.
        sensorType: confirmedWhenDefined(specs.sensor_type ?? undefined),
        aspectRatio: confirmed(specs.aspect_ratio),
        videoResolution: confirmed(specs.video_resolution),
        // Nullable en catalogue (voir docs/fpv-camera-import-blocked-missing-specs.md) :
        // non représentable par un schéma d'extraction (value: number), on
        // omet la clé plutôt que de forcer une valeur invalide.
        frameRateFps: confirmedWhenDefined(specs.frame_rate_fps ?? undefined),
        fieldOfViewDegrees: confirmedWhenDefined(
          specs.field_of_view_degrees ?? undefined,
        ),
        minInputVoltageVolts: confirmed(specs.min_input_voltage_volts),
        maxInputVoltageVolts: confirmed(specs.max_input_voltage_volts),
        // Nullable en catalogue (voir docs/fpv-camera-import-blocked-missing-specs.md) :
        // idem camera_type — on omet la clé plutôt que de forcer une valeur
        // invalide.
        cameraFormat: confirmedWhenDefined(specs.camera_format ?? undefined),
        cameraWidthMm: confirmedWhenDefined(specs.camera_width_mm ?? undefined),
        lowLightSupported: confirmedWhenDefined(
          specs.low_light_supported ?? undefined,
        ),
        cameraWeightGrams: confirmedWhenDefined(
          specs.camera_weight_grams ?? undefined,
        ),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "video-transmitter": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"video-transmitter">;
      return {
        transmitterType: confirmed(specs.transmitter_type),
        videoSystemText: confirmed(specs.video_system),
        frequencyBandText: confirmed(specs.frequency_band),
        // Nullable en catalogue (voir video-transmitter-specifications.ts) :
        // aucune source AliExpress fiable trouvée — on omet la clé plutôt
        // que de forcer une valeur invalide (ExtractedSpecValue<T> ne doit
        // jamais contenir null).
        channelCount: confirmedWhenDefined(specs.channel_count ?? undefined),
        minBatteryCells: confirmedWhenDefined(
          specs.min_battery_cells ?? undefined,
        ),
        maxBatteryCells: confirmedWhenDefined(
          specs.max_battery_cells ?? undefined,
        ),
        outputPowerMw: confirmed(specs.max_output_power_mw),
        fcConnection: confirmedWhenDefined(specs.fc_connection ?? undefined),
        uartCountRequired: confirmedWhenDefined(
          specs.uart_count_required ?? undefined,
        ),
        antennaConnectorText: confirmedWhenDefined(
          specs.antenna_connector ?? undefined,
        ),
        // Nullable en catalogue (voir video-transmitter-specifications.ts) :
        // fonctionnalités additionnelles souvent absentes des fiches produit,
        // on omet la clé plutôt que de forcer une valeur invalide.
        pitModeSupported: confirmedWhenDefined(
          specs.pit_mode_supported ?? undefined,
        ),
        microphoneSupported: confirmedWhenDefined(
          specs.microphone_supported ?? undefined,
        ),
        vtxWeightGrams: confirmedWhenDefined(
          specs.vtx_weight_grams ?? undefined,
        ),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "video-antenna": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"video-antenna">;
      return {
        antennaType: confirmed(specs.antenna_type),
        frequencyBandText: confirmed(specs.frequency_band),
        polarizationText: confirmed(specs.polarization),
        connectorTypeText: confirmed(specs.connector_type),
        gainDbi: confirmed(specs.gain_dbi),
        // Nullable en catalogue (voir video-antenna-specifications.ts) :
        // impédance/VSWR rarement publiées par les vendeurs — on omet la
        // clé plutôt que de forcer une valeur invalide.
        impedanceOhms: confirmedWhenDefined(
          specs.impedance_ohms ?? undefined,
        ),
        vswr: confirmedWhenDefined(specs.vswr ?? undefined),
        // Nullable en catalogue (voir video-antenna-specifications.ts) :
        // puissance d'entrée maximale non documentée par les fabricants —
        // on omet la clé plutôt que de forcer une valeur invalide.
        maxInputPowerWatts: confirmedWhenDefined(
          specs.max_input_power_watts ?? undefined,
        ),
        // Nullable en catalogue (voir video-antenna-specifications.ts) :
        // ne s'applique pas aux antennes à connecteur direct SMA/RP-SMA —
        // on omet la clé plutôt que de forcer une valeur invalide.
        cableLengthMm: confirmedWhenDefined(
          specs.cable_length_mm ?? undefined,
        ),
        antennaLengthMm: confirmed(specs.antenna_length_mm),
        // Nullable, même raison que max_input_power_watts ci-dessus.
        mountingStyle: confirmedWhenDefined(
          specs.mounting_style ?? undefined,
        ),
        weatherResistant: confirmedWhenDefined(
          specs.weather_resistant ?? undefined,
        ),
        // Nullable en catalogue (voir video-antenna-specifications.ts) :
        // non publié par certains fabricants/revendeurs — on omet la clé
        // plutôt que de forcer une valeur invalide.
        antennaWeightGrams: confirmedWhenDefined(
          specs.antenna_weight_grams ?? undefined,
        ),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "radio-receiver": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"radio-receiver">;
      return {
        receiverType: confirmed(specs.receiver_type),
        radioProtocolText: confirmed(specs.radio_protocol),
        frequencyBandText: confirmed(specs.frequency_band),
        fcConnection: confirmed(specs.fc_connection),
        // Nullable en catalogue (voir radio-receiver-specifications.ts) :
        // non documenté sur les récepteurs CRSF/ELRS grand public — on omet
        // la clé plutôt que de forcer une valeur invalide.
        uartCountRequired: confirmedWhenDefined(
          specs.uart_count_required ?? undefined,
        ),
        telemetrySupported: confirmed(specs.telemetry_supported),
        // Nullable en catalogue (voir radio-receiver-specifications.ts) :
        // terminologie non standardisée / non toujours documentée — on omet
        // la clé plutôt que de forcer une valeur invalide.
        diversityType: confirmedWhenDefined(
          specs.diversity_type ?? undefined,
        ),
        antennaCount: confirmed(specs.antenna_count),
        minInputVoltageVolts: confirmed(specs.min_input_voltage_volts),
        maxInputVoltageVolts: confirmed(specs.max_input_voltage_volts),
        failsafeSupported: confirmedWhenDefined(
          specs.failsafe_supported ?? undefined,
        ),
        receiverWeightGrams: confirmed(specs.receiver_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "gps-module": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"gps-module">;
      return {
        moduleType: confirmed(specs.module_type),
        fcConnectionText: confirmed(specs.fc_connection),
        uartCountRequired: confirmed(specs.uart_count_required),
        supportedConstellationsText: confirmed(specs.supported_constellations),
        // Nullable en catalogue (voir gps-module-specifications.ts) :
        // spécification datasheet, quasi jamais publiée sur une fiche
        // produit — on omet la clé plutôt que de forcer une valeur
        // invalide.
        updateRateHz: confirmedWhenDefined(specs.update_rate_hz ?? undefined),
        positionAccuracyMeters: confirmedWhenDefined(
          specs.position_accuracy_meters ?? undefined,
        ),
        coldStartTimeSeconds: confirmedWhenDefined(
          specs.cold_start_time_seconds ?? undefined,
        ),
        hotStartTimeSeconds: confirmedWhenDefined(
          specs.hot_start_time_seconds ?? undefined,
        ),
        minInputVoltageVolts: confirmedWhenDefined(
          specs.min_input_voltage_volts ?? undefined,
        ),
        maxInputVoltageVolts: confirmedWhenDefined(
          specs.max_input_voltage_volts ?? undefined,
        ),
        compassSupported: confirmed(specs.compass_supported),
        antennaTypeText: confirmedWhenDefined(
          specs.antenna_type ?? undefined,
        ),
        gpsWeightGrams: confirmed(specs.gps_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "buzzer": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"buzzer">;
      return {
        buzzerType: confirmed(specs.buzzer_type),
        powerSourceText: confirmed(specs.power_source),
        minBatteryCells: confirmed(specs.min_battery_cells),
        maxBatteryCells: confirmed(specs.max_battery_cells),
        // Nullable en catalogue (voir buzzer-specifications.ts) :
        // spécification datasheet, quasi jamais publiée sur une fiche
        // produit — on omet la clé plutôt que de forcer une valeur
        // invalide.
        controlInterface: confirmedWhenDefined(
          specs.control_interface ?? undefined,
        ),
        selfPowered: confirmed(specs.self_powered),
        backupBatteryCapacityMah: confirmedWhenDefined(
          specs.backup_battery_capacity_mah ?? undefined,
        ),
        backupRuntimeMinutes: confirmedWhenDefined(
          specs.backup_runtime_minutes ?? undefined,
        ),
        soundLevelDb: confirmedWhenDefined(specs.sound_level_db ?? undefined),
        lostModelAlarmSupported: confirmedWhenDefined(
          specs.lost_model_alarm_supported ?? undefined,
        ),
        lowVoltageAlarmSupported: confirmedWhenDefined(
          specs.low_voltage_alarm_supported ?? undefined,
        ),
        mountingStyle: confirmedWhenDefined(
          specs.mounting_style ?? undefined,
        ),
        buzzerWeightGrams: confirmed(specs.buzzer_weight_grams),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
    case "digital-vtx-system": {
      const specs = draft as ProviderProductStructuredSpecSourceDraft<"digital-vtx-system">;
      return {
        systemBrand: confirmed(specs.system_brand),
        systemGeneration: confirmed(specs.system_generation),
        includesAirUnit: confirmed(specs.includes_air_unit),
        includesGoggles: confirmed(specs.includes_goggles),
        includesAntenna: confirmed(specs.includes_antenna),
        maxResolution: confirmed(specs.max_resolution),
        // Nullable en catalogue (voir digital-vtx-system-specifications.ts) :
        // non publié systématiquement par les revendeurs — on omet la clé
        // plutôt que de forcer une valeur invalide.
        latencyMs: confirmedWhenDefined(specs.latency_ms ?? undefined),
        weightGrams: confirmedWhenDefined(specs.weight_grams ?? undefined),
        mountPatternMm: confirmedWhenDefined(
          specs.mount_pattern_mm ?? undefined,
        ),
        compatibleGoggles: confirmedWhenDefined(
          specs.compatible_goggles ?? undefined,
        ),
      } as ProviderProductStructuredSpecExtraction<TCategory>;
    }
  }
}
