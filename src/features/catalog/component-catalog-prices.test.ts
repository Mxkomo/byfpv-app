import { describe, expect, it } from "vitest";
import {
  mapBatteryRow,
  type ComponentBatteryRow,
} from "./battery-catalog";
import {
  mapBuzzerRow,
  type ComponentBuzzerRow,
} from "./buzzer-catalog";
import { mapEscRow, type ComponentEscRow } from "./esc-catalog";
import {
  mapFlightControllerRow,
  type ComponentFlightControllerRow,
} from "./flight-controller-catalog";
import { mapFrameRow, type ComponentFrameRow } from "./frame-catalog";
import {
  mapFpvCameraRow,
  type ComponentFpvCameraRow,
} from "./fpv-camera-catalog";
import {
  mapGpsModuleRow,
  type ComponentGpsModuleRow,
} from "./gps-module-catalog";
import { mapMotorRow, type ComponentMotorRow } from "./motor-catalog";
import {
  mapPropellerRow,
  type ComponentPropellerRow,
} from "./propeller-catalog";
import {
  mapRadioReceiverRow,
  type ComponentRadioReceiverRow,
} from "./radio-receiver-catalog";
import {
  mapVideoAntennaRow,
  type ComponentVideoAntennaRow,
} from "./video-antenna-catalog";
import {
  mapVideoTransmitterRow,
  type ComponentVideoTransmitterRow,
} from "./video-transmitter-catalog";

const frameRow: ComponentFrameRow = {
  id: "frame-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Frame 5",
  slug: "byfpv-demo-frame-5",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 3999,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 118,
    frame_format: "freestyle-x",
    digital_vtx_mount_patterns_mm: null,
  },
};

const motorRow: ComponentMotorRow = {
  id: "motor-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Motor 2207 1950KV",
  slug: "byfpv-demo-motor-2207-1950kv",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 1599,
  specifications: {
    stator_width_mm: 22,
    stator_height_mm: 7,
    kv: 1950,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 33,
    min_battery_cells: 4,
    max_battery_cells: 6,
  },
};

const propellerRow: ComponentPropellerRow = {
  id: "propeller-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Propeller 5 Inch Balanced",
  slug: "byfpv-demo-propeller-5-inch-balanced",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 449,
  specifications: {
    diameter_inches: 5,
    pitch_inches: 4.3,
    blade_count: 3,
    shaft_hole_mm: 5,
    hub_thickness_mm: 6.2,
    material: "polycarbonate",
    mount_type: "standard-shaft",
    propeller_weight_grams: 4.8,
  },
};

const batteryRow: ComponentBatteryRow = {
  id: "battery-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Battery 4S 1500mAh",
  slug: "byfpv-demo-battery-4s-1500mah",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 2799,
  specifications: {
    chemistry: "LiPo",
    cell_count: 4,
    capacity_mah: 1500,
    continuous_discharge_c: 100,
    burst_discharge_c: 200,
    connector_type: "XT60",
    battery_weight_grams: 185,
  },
};

const escRow: ComponentEscRow = {
  id: "esc-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo ESC 45A 3-6S 20x20",
  slug: "byfpv-demo-esc-45a-3-6s-20x20",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 4999,
  specifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 14,
  },
};

const flightControllerRow: ComponentFlightControllerRow = {
  id: "fc-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo FC F405 20x20 3-6S",
  slug: "byfpv-demo-fc-f405-20x20-3-6s",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 3999,
  specifications: {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "20x20",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 6.5,
  },
};

const radioReceiverRow: ComponentRadioReceiverRow = {
  id: "radio-receiver-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo RX Nano 2.4 Diversity",
  slug: "byfpv-demo-rx-nano-2-4-diversity",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 1799,
  specifications: {
    receiver_type: "Serial receiver",
    radio_protocol: "ByLink 2.4",
    frequency_band: "2.4 GHz",
    fc_connection: "UART",
    uart_count_required: 1,
    telemetry_supported: true,
    diversity_type: "True diversity",
    antenna_count: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    failsafe_supported: true,
    receiver_weight_grams: 2,
  },
};

const videoTransmitterRow: ComponentVideoTransmitterRow = {
  id: "video-transmitter-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo VTX Nano Analog 200",
  slug: "byfpv-demo-vtx-nano-analog-200",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 2499,
  specifications: {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 2,
    max_battery_cells: 4,
    power_source: "direct-battery",
    max_output_power_mw: 200,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: false,
    vtx_weight_grams: 4.5,
  },
};

const gpsModuleRow: ComponentGpsModuleRow = {
  id: "gps-module-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo GPS Nano 5 Hz",
  slug: "byfpv-demo-gps-nano-5hz",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 1299,
  specifications: {
    module_type: "GPS",
    fc_connection: "UART",
    uart_count_required: 1,
    supported_constellations: "GPS+GLONASS",
    update_rate_hz: 5,
    position_accuracy_meters: 2.5,
    cold_start_time_seconds: 30,
    hot_start_time_seconds: 2,
    min_input_voltage_volts: 4.5,
    max_input_voltage_volts: 5.5,
    compass_supported: false,
    antenna_type: "Ceramic patch",
    gps_weight_grams: 4,
  },
};

const buzzerRow: ComponentBuzzerRow = {
  id: "buzzer-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Buzzer Nano Backup 2-4S",
  slug: "byfpv-demo-buzzer-nano-backup-2-4s",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 999,
  specifications: {
    buzzer_type: "Autonomous lost model buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: 2,
    max_battery_cells: 4,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 20,
    backup_runtime_minutes: 20,
    sound_level_db: 85,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: true,
    mounting_style: "Adhesive pad",
    buzzer_weight_grams: 2.5,
  },
};

const fpvCameraRow: ComponentFpvCameraRow = {
  id: "fpv-camera-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Camera Nano Analog 1200",
  slug: "byfpv-demo-camera-nano-analog-1200",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 2499,
  specifications: {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "CMOS",
    aspect_ratio: "4:3",
    video_resolution: "1200 TVL",
    frame_rate_fps: 60,
    field_of_view_degrees: 160,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 36,
    camera_format: "Nano",
    camera_width_mm: 14,
    low_light_supported: true,
    camera_weight_grams: 3.5,
  },
};

const videoAntennaRow: ComponentVideoAntennaRow = {
  id: "video-antenna-1",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Antenna Micro RHCP 5.8 MMCX",
  slug: "byfpv-demo-antenna-micro-rhcp-5-8-mmcx",
  description: "Donnee fictive de demonstration.",
  image_url: null,
  price_cents: 1699,
  specifications: {
    antenna_type: "Omnidirectional",
    frequency_band: "5.8 GHz",
    polarization: "RHCP",
    connector_type: "MMCX",
    gain_dbi: 2.5,
    impedance_ohms: 50,
    vswr: 1.3,
    max_input_power_watts: 5,
    cable_length_mm: 80,
    antenna_length_mm: 55,
    mounting_style: "Flexible whip",
    weather_resistant: true,
    antenna_weight_grams: 3.2,
  },
};

describe("component catalog prices", () => {
  it("maps a positive frame price without modification", () => {
    expect(mapFrameRow(frameRow).priceCents).toBe(3999);
  });

  it("keeps a null frame price as null", () => {
    expect(mapFrameRow({ ...frameRow, price_cents: null }).priceCents).toBeNull();
  });

  it("maps a positive motor price without modification", () => {
    expect(mapMotorRow(motorRow).priceCents).toBe(1599);
  });

  it("keeps a null motor price as null", () => {
    expect(mapMotorRow({ ...motorRow, price_cents: null }).priceCents).toBeNull();
  });

  it("maps a positive propeller price without modification", () => {
    expect(mapPropellerRow(propellerRow).priceCents).toBe(449);
  });

  it("keeps a null propeller price as null", () => {
    expect(mapPropellerRow({ ...propellerRow, price_cents: null }).priceCents).toBeNull();
  });

  it("maps a positive battery price without modification", () => {
    expect(mapBatteryRow(batteryRow).priceCents).toBe(2799);
  });

  it("keeps a null battery price as null", () => {
    expect(mapBatteryRow({ ...batteryRow, price_cents: null }).priceCents).toBeNull();
  });

  it("maps a positive ESC price without modification", () => {
    expect(mapEscRow(escRow).priceCents).toBe(4999);
  });

  it("keeps a null ESC price as null", () => {
    expect(mapEscRow({ ...escRow, price_cents: null }).priceCents).toBeNull();
  });

  it("maps a positive flight controller price without modification", () => {
    expect(mapFlightControllerRow(flightControllerRow).priceCents).toBe(3999);
  });

  it("keeps a null flight controller price as null", () => {
    expect(
      mapFlightControllerRow({
        ...flightControllerRow,
        price_cents: null,
      }).priceCents,
    ).toBeNull();
  });

  it("maps a positive radio receiver price without modification", () => {
    expect(mapRadioReceiverRow(radioReceiverRow).priceCents).toBe(1799);
  });

  it("keeps a null radio receiver price as null", () => {
    expect(
      mapRadioReceiverRow({
        ...radioReceiverRow,
        price_cents: null,
      }).priceCents,
    ).toBeNull();
  });

  it("maps a positive video transmitter price without modification", () => {
    expect(mapVideoTransmitterRow(videoTransmitterRow).priceCents).toBe(2499);
  });

  it("keeps a null video transmitter price as null", () => {
    expect(
      mapVideoTransmitterRow({
        ...videoTransmitterRow,
        price_cents: null,
      }).priceCents,
    ).toBeNull();
  });

  it("maps a positive GPS module price without modification", () => {
    expect(mapGpsModuleRow(gpsModuleRow).priceCents).toBe(1299);
  });

  it("keeps a null GPS module price as null", () => {
    expect(
      mapGpsModuleRow({ ...gpsModuleRow, price_cents: null }).priceCents,
    ).toBeNull();
  });

  it("maps a positive buzzer price without modification", () => {
    expect(mapBuzzerRow(buzzerRow).priceCents).toBe(999);
  });

  it("keeps a null buzzer price as null", () => {
    expect(mapBuzzerRow({ ...buzzerRow, price_cents: null }).priceCents).toBeNull();
  });

  it("maps a positive FPV camera price without modification", () => {
    expect(mapFpvCameraRow(fpvCameraRow).priceCents).toBe(2499);
  });

  it("keeps a null FPV camera price as null", () => {
    expect(
      mapFpvCameraRow({ ...fpvCameraRow, price_cents: null }).priceCents,
    ).toBeNull();
  });

  it("maps a positive video antenna price without modification", () => {
    expect(mapVideoAntennaRow(videoAntennaRow).priceCents).toBe(1699);
  });

  it("keeps a null video antenna price as null", () => {
    expect(
      mapVideoAntennaRow({
        ...videoAntennaRow,
        price_cents: null,
      }).priceCents,
    ).toBeNull();
  });
});
