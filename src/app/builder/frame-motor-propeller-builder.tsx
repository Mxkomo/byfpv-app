"use client";

import { useState, type ReactNode } from "react";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogFpvCamera } from "@/features/catalog/fpv-camera-catalog";
import type { CatalogGpsModule } from "@/features/catalog/gps-module-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import {
  checkBatteryFlightControllerCompatibility,
  type BatteryFlightControllerCompatibilityResult,
} from "@/features/compatibility/battery-flight-controller-compatibility";
import {
  checkBatteryEscCompatibility,
  type BatteryEscCompatibilityResult,
} from "@/features/compatibility/battery-esc-compatibility";
import {
  checkBatteryVideoTransmitterCompatibility,
  type BatteryVideoTransmitterCompatibilityResult,
} from "@/features/compatibility/battery-video-transmitter-compatibility";
import {
  checkEscFlightControllerCompatibility,
  type EscFlightControllerCompatibilityResult,
} from "@/features/compatibility/esc-flight-controller-compatibility";
import {
  checkFrameMotorCompatibility,
  type FrameMotorCompatibilityResult,
} from "@/features/compatibility/frame-motor-compatibility";
import {
  checkFramePropellerCompatibility,
  type FramePropellerCompatibilityResult,
} from "@/features/compatibility/frame-propeller-compatibility";
import {
  checkFlightControllerRadioReceiverCompatibility,
  type FlightControllerRadioReceiverCompatibilityResult,
} from "@/features/compatibility/flight-controller-radio-receiver-compatibility";
import {
  checkMotorBatteryCompatibility,
  type MotorBatteryCompatibilityResult,
} from "@/features/compatibility/motor-battery-compatibility";
import {
  checkMotorPropellerCompatibility,
  type MotorPropellerCompatibilityResult,
} from "@/features/compatibility/motor-propeller-compatibility";
import {
  checkVideoTransmitterFpvCameraCompatibility,
  type VideoTransmitterFpvCameraCompatibilityResult,
} from "@/features/compatibility/video-transmitter-fpv-camera-compatibility";
import {
  checkVideoTransmitterVideoAntennaCompatibility,
  type VideoTransmitterVideoAntennaCompatibilityResult,
} from "@/features/compatibility/video-transmitter-video-antenna-compatibility";
import {
  BUILDER_SELECTION_STEPS,
  type BatteryBuilderOption,
  getBatteryStepState,
  getBatterySummaryValues,
  getBuilderConfigurationCompleteness,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
  updateSelectionAfterPropellerChange,
} from "./builder-battery-selection";
import {
  type BuilderBatteryBuzzerCompatibilityResult,
  type BuzzerBuilderOption,
  getBatteryBuzzerCompatibilityResult,
  getBuzzerStepState,
  getBuzzerSummaryValues,
  updateSelectionAfterBuzzerChange,
} from "./builder-buzzer-selection";
import {
  type FlightControllerBuilderOption,
  getFlightControllerStepState,
  getFlightControllerSummaryValues,
  updateSelectionAfterEscChange,
} from "./builder-flight-controller-selection";
import {
  type FpvCameraBuilderOption,
  getFpvCameraStepState,
  getFpvCameraSummaryValues,
  updateSelectionAfterFpvCameraChange,
} from "./builder-fpv-camera-selection";
import {
  type BuilderUartBudgetCompatibilityResult,
  type GpsModuleBuilderOption,
  getGpsModuleStepState,
  getGpsModuleSummaryValues,
  getUartBudgetCompatibilityResult,
  updateSelectionAfterGpsModuleChange,
} from "./builder-gps-module-selection";
import {
  type EscBuilderOption,
  getEscStepState,
  getEscSummaryValues,
  updateSelectionAfterBatteryChange,
} from "./builder-esc-selection";
import {
  type RadioReceiverBuilderOption,
  getRadioReceiverStepState,
  getRadioReceiverSummaryValues,
  updateSelectionAfterFlightControllerChange,
} from "./builder-radio-receiver-selection";
import {
  type VideoTransmitterBuilderOption,
  getVideoTransmitterStepState,
  getVideoTransmitterSummaryValues,
  updateSelectionAfterRadioReceiverChange,
  updateSelectionAfterVideoTransmitterChange,
} from "./builder-video-transmitter-selection";
import {
  type VideoAntennaBuilderOption,
  getVideoAntennaStepState,
  getVideoAntennaSummaryValues,
  updateSelectionAfterVideoAntennaChange,
} from "./builder-video-antenna-selection";

type FrameMotorPropellerBuilderProps = {
  frames: CatalogFrame[];
  motors: CatalogMotor[];
  propellers: CatalogPropeller[];
  batteries: CatalogBattery[];
  escs: CatalogEsc[];
  flightControllers: CatalogFlightController[];
  radioReceivers: CatalogRadioReceiver[];
  videoTransmitters: CatalogVideoTransmitter[];
  gpsModules: CatalogGpsModule[];
  buzzers: CatalogBuzzer[];
  fpvCameras: CatalogFpvCamera[];
  videoAntennas: CatalogVideoAntenna[];
};

type CompatibilityResult =
  | FramePropellerCompatibilityResult
  | FrameMotorCompatibilityResult
  | MotorPropellerCompatibilityResult
  | MotorBatteryCompatibilityResult
  | BatteryEscCompatibilityResult
  | BatteryFlightControllerCompatibilityResult
  | EscFlightControllerCompatibilityResult
  | FlightControllerRadioReceiverCompatibilityResult
  | BatteryVideoTransmitterCompatibilityResult
  | BuilderBatteryBuzzerCompatibilityResult["result"]
  | BuilderUartBudgetCompatibilityResult["result"]
  | VideoTransmitterFpvCameraCompatibilityResult
  | VideoTransmitterVideoAntennaCompatibilityResult;

type NamedCompatibilityResult = {
  name: string;
  result: CompatibilityResult;
};

function formatOptionLabel(component: { brand: string; model: string }) {
  return `${component.brand} — ${component.model}`;
}

function formatList(values: string[] | number[], unit?: string) {
  return values.map((value) => `${value}${unit ? ` ${unit}` : ""}`).join(", ");
}

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatDischargeRate(value: number | null) {
  return value === null ? "non communiqué" : `${value}C`;
}

function formatBatteryDetails(battery: CatalogBattery) {
  const specifications = battery.specifications;

  return `${specifications.chemistry} · ${formatCellCount(specifications.cell_count)} · ${specifications.capacity_mah} mAh · ${formatDischargeRate(specifications.continuous_discharge_c)}/${formatDischargeRate(specifications.burst_discharge_c)} · ${specifications.connector_type} · ${specifications.battery_weight_grams} g`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

function formatNullableCellRange(
  minCellCount: number | null,
  maxCellCount: number | null,
) {
  return minCellCount === null || maxCellCount === null
    ? "non communiqué"
    : formatCellRange(minCellCount, maxCellCount);
}

function formatEscDetails(esc: CatalogEsc) {
  const specifications = esc.specifications;

  return `${specifications.esc_type} · ${specifications.motor_output_count} sorties · ${specifications.continuous_current_amps} A continu / ${specifications.burst_current_amps} A burst · ${formatCellRange(specifications.min_battery_cells, specifications.max_battery_cells)} · ${specifications.mount_pattern_mm} mm · ${specifications.firmware} · ${specifications.power_connector_type} · ${specifications.esc_weight_grams} g`;
}

function formatBoolean(value: boolean | null) {
  return value === null ? "non communiqué" : value ? "Oui" : "Non";
}

function formatNullableText(value: string | null) {
  return value ?? "non communiqué";
}

function formatNullableNumber(value: number | null) {
  return value === null ? "non communiqué" : String(value);
}

function formatNullableUnit(value: number | null, unit: string) {
  return value === null ? "non communiqué" : `${value} ${unit}`;
}

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}-${maxVolts} V`;
}

function formatFlightControllerDetails(
  flightController: CatalogFlightController,
) {
  const specifications = flightController.specifications;

  return `${specifications.controller_type} · ${specifications.mcu} · ${specifications.gyro} · ${specifications.uart_count} UART · ${specifications.motor_output_count} sorties · ${formatCellRange(specifications.min_battery_cells, specifications.max_battery_cells)} · ${specifications.mount_pattern_mm} mm · ${specifications.firmware} · OSD ${formatBoolean(specifications.has_osd)} · Blackbox ${specifications.blackbox_storage_mb} Mo · Baromètre ${formatBoolean(specifications.has_barometer)} · ${specifications.fc_weight_grams} g`;
}

function formatRadioReceiverDetails(radioReceiver: CatalogRadioReceiver) {
  const specifications = radioReceiver.specifications;

  return `${specifications.receiver_type} · ${specifications.radio_protocol} · ${specifications.frequency_band} · ${specifications.fc_connection} · ${specifications.uart_count_required} UART requis · Télémétrie ${formatBoolean(specifications.telemetry_supported)} · ${formatNullableText(specifications.diversity_type)} · ${specifications.antenna_count} antenne${specifications.antenna_count > 1 ? "s" : ""} · ${formatVoltageRange(specifications.min_input_voltage_volts, specifications.max_input_voltage_volts)} · Failsafe ${formatBoolean(specifications.failsafe_supported)} · ${specifications.receiver_weight_grams} g`;
}

function formatVideoTransmitterDetails(
  videoTransmitter: CatalogVideoTransmitter,
) {
  const specifications = videoTransmitter.specifications;

  return `${specifications.transmitter_type} · ${specifications.video_system} · ${specifications.frequency_band} · ${specifications.channel_count} canaux · ${formatNullableCellRange(specifications.min_battery_cells, specifications.max_battery_cells)} · ${specifications.max_output_power_mw} mW · ${formatNullableText(specifications.fc_connection)} · ${formatNullableNumber(specifications.uart_count_required)} UART requis · ${formatNullableText(specifications.antenna_connector)} · Mode pit ${formatBoolean(specifications.pit_mode_supported)} · Microphone ${formatBoolean(specifications.microphone_supported)} · ${formatNullableUnit(specifications.vtx_weight_grams, "g")}`;
}

function formatGpsModuleDetails(gpsModule: CatalogGpsModule) {
  const specifications = gpsModule.specifications;

  return `${specifications.module_type} · ${specifications.fc_connection} · ${specifications.uart_count_required} UART requis · ${specifications.supported_constellations} · ${specifications.update_rate_hz} Hz · ${specifications.position_accuracy_meters} m · Froid ${specifications.cold_start_time_seconds} s · Chaud ${specifications.hot_start_time_seconds} s · ${formatVoltageRange(specifications.min_input_voltage_volts, specifications.max_input_voltage_volts)} · Compas ${formatBoolean(specifications.compass_supported)} · ${specifications.antenna_type} · ${specifications.gps_weight_grams} g`;
}

function formatBuzzerDetails(buzzer: CatalogBuzzer) {
  const specifications = buzzer.specifications;

  return `${specifications.buzzer_type} · ${specifications.power_source} · ${specifications.min_battery_cells}–${specifications.max_battery_cells}S · ${specifications.control_interface} · Autonome ${formatBoolean(specifications.self_powered)} · Secours ${specifications.backup_battery_capacity_mah} mAh · ${specifications.backup_runtime_minutes} min · ${specifications.sound_level_db} dB · Modèle perdu ${formatBoolean(specifications.lost_model_alarm_supported)} · Tension basse ${formatBoolean(specifications.low_voltage_alarm_supported)} · ${specifications.mounting_style} · ${specifications.buzzer_weight_grams} g`;
}

function formatFpvCameraDetails(fpvCamera: CatalogFpvCamera) {
  const specifications = fpvCamera.specifications;

  return `${formatNullableText(specifications.camera_type)} · ${specifications.video_system} · ${formatNullableText(specifications.sensor_type)} · ${specifications.aspect_ratio} · ${specifications.video_resolution} · ${formatNullableNumber(specifications.frame_rate_fps)} fps · ${formatNullableNumber(specifications.field_of_view_degrees)}° · ${formatVoltageRange(specifications.min_input_voltage_volts, specifications.max_input_voltage_volts)} · ${formatNullableText(specifications.camera_format)} · ${formatNullableNumber(specifications.camera_width_mm)} mm · Faible luminosité ${formatBoolean(specifications.low_light_supported)} · ${formatNullableNumber(specifications.camera_weight_grams)} g`;
}

function formatVideoAntennaDetails(videoAntenna: CatalogVideoAntenna) {
  const specifications = videoAntenna.specifications;

  return `${specifications.antenna_type} · ${specifications.frequency_band} · ${specifications.polarization} · ${specifications.connector_type} · ${specifications.gain_dbi} dBi · ${formatNullableNumber(specifications.impedance_ohms)} Ω · VSWR ${formatNullableNumber(specifications.vswr)} · ${specifications.max_input_power_watts} W · Câble ${specifications.cable_length_mm} mm · Antenne ${specifications.antenna_length_mm} mm · ${specifications.mounting_style} · Intempéries ${formatBoolean(specifications.weather_resistant)} · ${specifications.antenna_weight_grams} g`;
}

function EmptyNotice({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">
      {children}
    </p>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  disabled,
  placeholder,
  emptyLabel,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  placeholder: string;
  emptyLabel: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-zinc-700">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-950 shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500"
      >
        <option value="">{disabled ? emptyLabel : placeholder}</option>
        {children}
      </select>
    </div>
  );
}

function BatteryOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: BatteryBuilderOption;
  isSelected: boolean;
  onSelect: (batteryId: string) => void;
}) {
  const { battery, compatibility, isCompatible } = option;
  const status = isCompatible ? "Compatible" : "Incompatible";

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(battery.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={battery.imageUrl ? "img" : undefined}
        aria-label={
          battery.imageUrl
            ? `Image de la batterie ${battery.brand} ${battery.model}`
            : undefined
        }
        style={
          battery.imageUrl
            ? { backgroundImage: `url(${battery.imageUrl})` }
            : {}
        }
      >
        {battery.imageUrl ? (
          <span className="sr-only">
            Image de la batterie {battery.brand} {battery.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {battery.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {battery.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatBatteryDetails(battery)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {compatibility.message}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionnée"
            : isCompatible
              ? "Choisir cette batterie"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function EscOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: EscBuilderOption;
  isSelected: boolean;
  onSelect: (escId: string) => void;
}) {
  const { esc, compatibility, isCompatible } = option;
  const status = isCompatible ? "Compatible" : "Incompatible";

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(esc.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={esc.imageUrl ? "img" : undefined}
        aria-label={
          esc.imageUrl ? `Image de l'ESC ${esc.brand} ${esc.model}` : undefined
        }
        style={esc.imageUrl ? { backgroundImage: `url(${esc.imageUrl})` } : {}}
      >
        {esc.imageUrl ? (
          <span className="sr-only">
            Image de l&apos;ESC {esc.brand} {esc.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {esc.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">{esc.model}</span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatEscDetails(esc)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {compatibility.message}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionné"
            : isCompatible
              ? "Choisir cet ESC"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function FlightControllerOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: FlightControllerBuilderOption;
  isSelected: boolean;
  onSelect: (flightControllerId: string) => void;
}) {
  const {
    flightController,
    batteryCompatibility,
    escCompatibility,
    incompatibilityMessages,
    isCompatible,
  } = option;
  const status = isCompatible ? "Compatible" : "Incompatible";
  const messages = isCompatible
    ? [batteryCompatibility.message, escCompatibility.message]
    : incompatibilityMessages;

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(flightController.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={flightController.imageUrl ? "img" : undefined}
        aria-label={
          flightController.imageUrl
            ? `Image du contrôleur de vol ${flightController.brand} ${flightController.model}`
            : undefined
        }
        style={
          flightController.imageUrl
            ? { backgroundImage: `url(${flightController.imageUrl})` }
            : {}
        }
      >
        {flightController.imageUrl ? (
          <span className="sr-only">
            Image du contrôleur de vol {flightController.brand}{" "}
            {flightController.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {flightController.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {flightController.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatFlightControllerDetails(flightController)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="space-y-1 text-sm leading-6 text-zinc-700">
          {messages.map((message) => (
            <span key={message} className="block">
              {message}
            </span>
          ))}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionné"
            : isCompatible
              ? "Choisir ce contrôleur de vol"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function RadioReceiverOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: RadioReceiverBuilderOption;
  isSelected: boolean;
  onSelect: (radioReceiverId: string) => void;
}) {
  const { radioReceiver, compatibility, isCompatible } = option;
  const status = isCompatible ? "Compatible" : "Incompatible";

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(radioReceiver.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={radioReceiver.imageUrl ? "img" : undefined}
        aria-label={
          radioReceiver.imageUrl
            ? `Image du récepteur radio ${radioReceiver.brand} ${radioReceiver.model}`
            : undefined
        }
        style={
          radioReceiver.imageUrl
            ? { backgroundImage: `url(${radioReceiver.imageUrl})` }
            : {}
        }
      >
        {radioReceiver.imageUrl ? (
          <span className="sr-only">
            Image du récepteur radio {radioReceiver.brand}{" "}
            {radioReceiver.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {radioReceiver.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {radioReceiver.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatRadioReceiverDetails(radioReceiver)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {compatibility.message}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionné"
            : isCompatible
              ? "Choisir ce récepteur radio"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function VideoTransmitterOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: VideoTransmitterBuilderOption;
  isSelected: boolean;
  onSelect: (videoTransmitterId: string) => void;
}) {
  const {
    videoTransmitter,
    batteryCompatibility,
    uartBudgetCompatibility,
    incompatibilityMessages,
    isCompatible,
  } = option;
  const status = isCompatible ? "Compatible" : "Incompatible";
  const messages = isCompatible
    ? [batteryCompatibility.message, uartBudgetCompatibility.message]
    : incompatibilityMessages;

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(videoTransmitter.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={videoTransmitter.imageUrl ? "img" : undefined}
        aria-label={
          videoTransmitter.imageUrl
            ? `Image de l'émetteur vidéo ${videoTransmitter.brand} ${videoTransmitter.model}`
            : undefined
        }
        style={
          videoTransmitter.imageUrl
            ? { backgroundImage: `url(${videoTransmitter.imageUrl})` }
            : {}
        }
      >
        {videoTransmitter.imageUrl ? (
          <span className="sr-only">
            Image de l&apos;émetteur vidéo {videoTransmitter.brand}{" "}
            {videoTransmitter.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {videoTransmitter.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {videoTransmitter.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatVideoTransmitterDetails(videoTransmitter)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="space-y-1 text-sm leading-6 text-zinc-700">
          {messages.map((message) => (
            <span key={message} className="block">
              {message}
            </span>
          ))}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionné"
            : isCompatible
              ? "Choisir cet émetteur vidéo"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function GpsModuleOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: GpsModuleBuilderOption;
  isSelected: boolean;
  onSelect: (gpsModuleId: string) => void;
}) {
  const { gpsModule, compatibility, incompatibilityMessages, isCompatible } =
    option;
  const status = isCompatible ? "Compatible" : "Incompatible";
  const messages = isCompatible
    ? [compatibility.message]
    : incompatibilityMessages;

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(gpsModule.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={gpsModule.imageUrl ? "img" : undefined}
        aria-label={
          gpsModule.imageUrl
            ? `Image du module GPS ${gpsModule.brand} ${gpsModule.model}`
            : undefined
        }
        style={
          gpsModule.imageUrl
            ? { backgroundImage: `url(${gpsModule.imageUrl})` }
            : {}
        }
      >
        {gpsModule.imageUrl ? (
          <span className="sr-only">
            Image du module GPS {gpsModule.brand} {gpsModule.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {gpsModule.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {gpsModule.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatGpsModuleDetails(gpsModule)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="space-y-1 text-sm leading-6 text-zinc-700">
          {messages.map((message) => (
            <span key={message} className="block">
              {message}
            </span>
          ))}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionné"
            : isCompatible
              ? "Choisir ce module GPS"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function BuzzerOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: BuzzerBuilderOption;
  isSelected: boolean;
  onSelect: (buzzerId: string) => void;
}) {
  const { buzzer, compatibility, incompatibilityMessages, isCompatible } =
    option;
  const status = isCompatible ? "Compatible" : "Incompatible";
  const messages = isCompatible
    ? [compatibility.message]
    : incompatibilityMessages;

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(buzzer.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={buzzer.imageUrl ? "img" : undefined}
        aria-label={
          buzzer.imageUrl
            ? `Image du buzzer ${buzzer.brand} ${buzzer.model}`
            : undefined
        }
        style={
          buzzer.imageUrl
            ? { backgroundImage: `url(${buzzer.imageUrl})` }
            : {}
        }
      >
        {buzzer.imageUrl ? (
          <span className="sr-only">
            Image du buzzer {buzzer.brand} {buzzer.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {buzzer.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {buzzer.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatBuzzerDetails(buzzer)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="space-y-1 text-sm leading-6 text-zinc-700">
          {messages.map((message) => (
            <span key={message} className="block">
              {message}
            </span>
          ))}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionné"
            : isCompatible
              ? "Choisir ce buzzer"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function FpvCameraOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: FpvCameraBuilderOption;
  isSelected: boolean;
  onSelect: (fpvCameraId: string) => void;
}) {
  const { fpvCamera, compatibility, isCompatible } = option;
  const status = isCompatible ? "Compatible" : "Incompatible";

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(fpvCamera.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={fpvCamera.imageUrl ? "img" : undefined}
        aria-label={
          fpvCamera.imageUrl
            ? `Image de la caméra FPV ${fpvCamera.brand} ${fpvCamera.model}`
            : undefined
        }
        style={
          fpvCamera.imageUrl
            ? { backgroundImage: `url(${fpvCamera.imageUrl})` }
            : {}
        }
      >
        {fpvCamera.imageUrl ? (
          <span className="sr-only">
            Image de la caméra FPV {fpvCamera.brand} {fpvCamera.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {fpvCamera.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {fpvCamera.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatFpvCameraDetails(fpvCamera)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {compatibility.message}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionnée"
            : isCompatible
              ? "Choisir cette caméra FPV"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function VideoAntennaOptionCard({
  option,
  isSelected,
  onSelect,
}: {
  option: VideoAntennaBuilderOption;
  isSelected: boolean;
  onSelect: (videoAntennaId: string) => void;
}) {
  const {
    videoAntenna,
    compatibility,
    incompatibilityMessages,
    isCompatible,
  } = option;
  const status = isCompatible ? "Compatible" : "Incompatible";
  const messages = isCompatible
    ? [compatibility.message]
    : incompatibilityMessages;

  return (
    <button
      type="button"
      disabled={!isCompatible}
      onClick={() => {
        if (isCompatible) {
          onSelect(videoAntenna.id);
        }
      }}
      aria-pressed={isCompatible ? isSelected : undefined}
      className={`flex w-full flex-col overflow-hidden rounded-md border bg-white text-left shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 ${
        isSelected && isCompatible
          ? "border-zinc-950"
          : "border-zinc-200 hover:border-zinc-400"
      } disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:opacity-75 disabled:hover:border-zinc-200`}
    >
      <span
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={videoAntenna.imageUrl ? "img" : undefined}
        aria-label={
          videoAntenna.imageUrl
            ? `Image de l'antenne vidéo ${videoAntenna.brand} ${videoAntenna.model}`
            : undefined
        }
        style={
          videoAntenna.imageUrl
            ? { backgroundImage: `url(${videoAntenna.imageUrl})` }
            : {}
        }
      >
        {videoAntenna.imageUrl ? (
          <span className="sr-only">
            Image de l&apos;antenne vidéo {videoAntenna.brand}{" "}
            {videoAntenna.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </span>
      <span className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold text-zinc-500">
          {videoAntenna.brand}
        </span>
        <span className="text-base font-bold text-zinc-950">
          {videoAntenna.model}
        </span>
        <span className="text-sm leading-6 text-zinc-700">
          {formatVideoAntennaDetails(videoAntenna)}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {status}
        </span>
        <span className="space-y-1 text-sm leading-6 text-zinc-700">
          {messages.map((message) => (
            <span key={message} className="block">
              {message}
            </span>
          ))}
        </span>
        <span className="text-xs font-semibold uppercase text-zinc-600">
          {isSelected
            ? "Sélectionnée"
            : isCompatible
              ? "Choisir cette antenne vidéo"
              : "Non sélectionnable"}
        </span>
      </span>
    </button>
  );
}

function FrameSummary({ frame }: { frame: CatalogFrame }) {
  const specifications = frame.specifications;

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Frame sélectionnée
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {frame.brand} — {frame.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Hélices max.</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.max_prop_size_inches} pouces
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montages moteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatList(specifications.motor_mount_patterns_mm, "mm")}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function MotorSummary({ motor }: { motor: CatalogMotor }) {
  const specifications = motor.specifications;

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Moteur sélectionné
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {motor.brand} — {motor.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Stator</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.stator_width_mm}x
            {specifications.stator_height_mm} mm
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">KV</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.kv} KV
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage frame</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.mount_pattern_mm} mm
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage hélice</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.propeller_mount_type}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.min_battery_cells}S à{" "}
            {specifications.max_battery_cells}S
          </dd>
        </div>
      </dl>
    </section>
  );
}

function PropellerSummary({ propeller }: { propeller: CatalogPropeller }) {
  const specifications = propeller.specifications;

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Hélice sélectionnée
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {propeller.brand} — {propeller.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Diamètre</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.diameter_inches} pouces
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Pas</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatNullableUnit(specifications.pitch_inches, "pouces")}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Montage hélice</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatNullableText(specifications.mount_type)}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function BatterySummary({ battery }: { battery: CatalogBattery }) {
  const summary = getBatterySummaryValues(battery);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Batterie sélectionnée
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {battery.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Cellules</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.cellCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Capacité</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.capacity}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Connecteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.connector}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function EscSummary({ esc }: { esc: CatalogEsc }) {
  const summary = getEscSummaryValues(esc);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        ESC sélectionné
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {esc.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Type</dt>
          <dd className="mt-1 font-semibold text-zinc-950">{summary.type}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Courant</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.current}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.batteryRange}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.mountPattern}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function FlightControllerSummary({
  flightController,
}: {
  flightController: CatalogFlightController;
}) {
  const summary = getFlightControllerSummaryValues(flightController);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Contrôleur de vol sélectionné
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {flightController.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">MCU</dt>
          <dd className="mt-1 font-semibold text-zinc-950">{summary.mcu}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Gyroscope</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.gyro}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.uartCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Sorties moteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.motorOutputs}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.batteryRange}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.mountPattern}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Firmware</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.firmware}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function RadioReceiverSummary({
  radioReceiver,
}: {
  radioReceiver: CatalogRadioReceiver;
}) {
  const summary = getRadioReceiverSummaryValues(radioReceiver);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Récepteur radio sélectionné
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {radioReceiver.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Protocole</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.protocol}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Fréquence</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.frequency}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Connexion FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.fcConnection}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART requis</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.uartRequired}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Diversité</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.diversity}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Antennes</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.antennaCount}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Tension</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.voltageRange}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function VideoTransmitterSummary({
  videoTransmitter,
}: {
  videoTransmitter: CatalogVideoTransmitter;
}) {
  const summary = getVideoTransmitterSummaryValues(videoTransmitter);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Émetteur vidéo sélectionné
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {videoTransmitter.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Système</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.videoSystem}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Fréquence</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.frequency}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Canaux</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.channels}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.batteryRange}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Puissance max.</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.maxPower}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Connexion FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.fcConnection}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART requis</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.uartRequired}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Connecteur antenne</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.antennaConnector}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function GpsModuleSummary({ gpsModule }: { gpsModule: CatalogGpsModule }) {
  const summary = getGpsModuleSummaryValues(gpsModule);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Module GPS sélectionné
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {gpsModule.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Type</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.type}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Connexion FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.fcConnection}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART requis</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.uartRequired}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Constellations</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.constellations}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Fréquence</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.updateRate}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Précision</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.accuracy}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Démarrage froid</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.coldStart}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Démarrage chaud</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.hotStart}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Tension</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.voltageRange}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Compas</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.compass}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Antenne</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.antenna}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Poids</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.weight}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function BuzzerSummary({ buzzer }: { buzzer: CatalogBuzzer }) {
  const summary = getBuzzerSummaryValues(buzzer);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Buzzer sélectionné
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {buzzer.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Type</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.type}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Alimentation</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.powerSource}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Cellules</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.batteryRange}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Interface</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.controlInterface}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Autonome</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.selfPowered}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Capacité secours</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.backupCapacity}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Autonomie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.backupRuntime}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Niveau sonore</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.soundLevel}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Modèle perdu</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.lostModelAlarm}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Tension basse</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.lowVoltageAlarm}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.mountingStyle}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Poids</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.weight}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function FpvCameraSummary({ fpvCamera }: { fpvCamera: CatalogFpvCamera }) {
  const summary = getFpvCameraSummaryValues(fpvCamera);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Caméra FPV sélectionnée
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {fpvCamera.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Système</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.videoSystem}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Capteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.sensor}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Ratio</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.aspectRatio}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Résolution</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.resolution}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Images/s</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.frameRate}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Champ de vision</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.fieldOfView}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Tension</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.voltageRange}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Format</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.format}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Largeur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.width}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Faible luminosité</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.lowLight}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Poids</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.weight}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function VideoAntennaSummary({
  videoAntenna,
}: {
  videoAntenna: CatalogVideoAntenna;
}) {
  const summary = getVideoAntennaSummaryValues(videoAntenna);

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        Antenne vidéo sélectionnée
      </h2>
      <p className="mt-2 text-sm font-semibold text-zinc-500">
        {videoAntenna.brand} — {summary.model}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Type</dt>
          <dd className="mt-1 font-semibold text-zinc-950">{summary.type}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Bande</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.frequency}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Polarisation</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.polarization}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Connecteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.connector}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Gain</dt>
          <dd className="mt-1 font-semibold text-zinc-950">{summary.gain}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Impédance</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.impedance}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">VSWR</dt>
          <dd className="mt-1 font-semibold text-zinc-950">{summary.vswr}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Puissance max.</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.maxInputPower}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Longueur câble</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.cableLength}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Longueur antenne</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.antennaLength}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.mountingStyle}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Intempéries</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.weatherResistant}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Poids</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {summary.weight}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function EmptySummary({ title }: { title: string }) {
  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-lg font-bold tracking-normal text-zinc-950">
        {title}
      </h2>
      <p className="mt-3 text-sm leading-6 text-zinc-700">
        Aucun composant sélectionné.
      </p>
    </section>
  );
}

function CompatibilityDetails({ result }: { result: CompatibilityResult }) {
  if ("videoTransmitterAntennaConnector" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Bande VTX</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoTransmitterFrequencyBand}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Bande antenne</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoAntennaFrequencyBand}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Connecteur VTX</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoTransmitterAntennaConnector}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Connecteur antenne</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoAntennaConnector}
          </dd>
        </div>
      </>
    );
  }

  if ("videoTransmitterVideoSystem" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Système VTX</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoTransmitterVideoSystem}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Système caméra FPV</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.fpvCameraVideoSystem}
          </dd>
        </div>
      </>
    );
  }

  if ("frameMaxPropSizeInches" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Diamètre hélice</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.propellerDiameterInches} pouces
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Limite frame</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.frameMaxPropSizeInches} pouces
          </dd>
        </div>
      </>
    );
  }

  if ("frameMotorMountPatternsMm" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Motif moteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.motorMountPatternMm} mm
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Motifs frame</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatList(result.frameMotorMountPatternsMm, "mm")}
          </dd>
        </div>
      </>
    );
  }

  if ("buzzerMinBatteryCells" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Cellules batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.batteryCellCount)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Minimum buzzer</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.buzzerMinBatteryCells)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Maximum buzzer</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.buzzerMaxBatteryCells)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Minimum satisfait</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatBoolean(result.meetsMinimumCellCount)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Maximum non dépassé</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatBoolean(result.doesNotExceedMaximumCellCount)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Dans la plage</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatBoolean(result.isWithinSupportedCellRange)}
          </dd>
        </div>
      </>
    );
  }

  if ("videoTransmitterMinBatteryCells" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.batteryCellCount)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Minimum VTX</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoTransmitterMinBatteryCells === null
              ? "Non communiqué"
              : formatCellCount(result.videoTransmitterMinBatteryCells)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Maximum VTX</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoTransmitterMaxBatteryCells === null
              ? "Non communiqué"
              : formatCellCount(result.videoTransmitterMaxBatteryCells)}
          </dd>
        </div>
      </>
    );
  }

  if ("flightControllerMinBatteryCells" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.batteryCellCount)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Plage FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellRange(
              result.flightControllerMinBatteryCells,
              result.flightControllerMaxBatteryCells,
            )}
          </dd>
        </div>
      </>
    );
  }

  if ("escMountPatternMm" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Montage ESC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.escMountPatternMm} mm
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.flightControllerMountPatternMm} mm
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Sorties ESC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.escMotorOutputCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Sorties FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.flightControllerMotorOutputCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage compatible</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatBoolean(result.mountPatternMatches)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Sorties suffisantes</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatBoolean(result.motorOutputCountFits)}
          </dd>
        </div>
      </>
    );
  }

  if ("escMinBatteryCells" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.batteryCellCount)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Plage ESC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellRange(
              result.escMinBatteryCells,
              result.escMaxBatteryCells,
            )}
          </dd>
        </div>
      </>
    );
  }

  if ("motorMinBatteryCells" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">Batterie</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.batteryCellCount)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Plage moteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatCellCount(result.motorMinBatteryCells)} à{" "}
            {formatCellCount(result.motorMaxBatteryCells)}
          </dd>
        </div>
      </>
    );
  }

  if ("totalPeripheralUartCountRequired" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">UART FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.flightControllerUartCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART récepteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.radioReceiverUartCountRequired}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART VTX</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoTransmitterUartCountRequired}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART GPS</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.gpsModuleUartCountRequired}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Total requis</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.totalPeripheralUartCountRequired}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART restants</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.remainingUartCount}
          </dd>
        </div>
      </>
    );
  }

  if ("totalRequiredUartCount" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">UART FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.flightControllerUartCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART récepteur</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.radioReceiverRequiredUartCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART VTX</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.videoTransmitterRequiredUartCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Total requis</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.totalRequiredUartCount}
          </dd>
        </div>
      </>
    );
  }

  if ("flightControllerUartCount" in result) {
    return (
      <>
        <div>
          <dt className="font-medium text-zinc-500">UART FC</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.flightControllerUartCount}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">UART récepteur requis</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {result.radioReceiverRequiredUartCount}
          </dd>
        </div>
      </>
    );
  }

  return (
    <>
      <div>
        <dt className="font-medium text-zinc-500">Montage moteur</dt>
        <dd className="mt-1 font-semibold text-zinc-950">
          {result.motorPropellerMountType}
        </dd>
      </div>
      <div>
        <dt className="font-medium text-zinc-500">Montage hélice</dt>
        <dd className="mt-1 font-semibold text-zinc-950">
          {result.propellerMountType}
        </dd>
      </div>
    </>
  );
}

function CompatibilityCard({ name, result }: NamedCompatibilityResult) {
  const title = result.compatible ? "Compatible" : "Incompatible";
  const statusClassName = result.compatible
    ? "border-emerald-200 bg-emerald-50"
    : "border-amber-200 bg-amber-50";

  return (
    <article className={`rounded-md border p-5 ${statusClassName}`}>
      <header className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-zinc-500">{name}</p>
        <h3 className="text-xl font-bold tracking-normal text-zinc-950">
          {title}
        </h3>
      </header>
      <p className="mt-3 text-sm leading-6 text-zinc-700">{result.message}</p>
      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
        <CompatibilityDetails result={result} />
        <div className="sm:col-span-3">
          <dt className="font-medium text-zinc-500">Code métier</dt>
          <dd className="mt-1 break-all font-mono text-xs font-semibold text-zinc-700">
            {result.code}
          </dd>
        </div>
      </dl>
    </article>
  );
}

function GlobalResult({ results }: { results: NamedCompatibilityResult[] }) {
  const compatibleCount = results.filter(({ result }) => result.compatible).length;
  const isCompatible = compatibleCount === results.length;
  const statusClassName = isCompatible
    ? "border-emerald-300 bg-emerald-50"
    : "border-amber-300 bg-amber-50";

  return (
    <section className={`rounded-md border p-5 ${statusClassName}`}>
      <p className="text-sm font-semibold uppercase text-zinc-500">
        Résultat global
      </p>
      <h2 className="mt-2 text-2xl font-bold tracking-normal text-zinc-950">
        {isCompatible
          ? "Configuration compatible"
          : "Configuration incompatible"}
      </h2>
      <p className="mt-3 text-sm font-semibold text-zinc-700">
        {compatibleCount} vérification{compatibleCount > 1 ? "s" : ""}{" "}
        compatible{compatibleCount > 1 ? "s" : ""} sur {results.length}
      </p>
    </section>
  );
}

function MissingSelections({
  missingCompatibleComponents,
}: {
  missingCompatibleComponents: string[];
}) {
  if (missingCompatibleComponents.length === 0) {
    return null;
  }

  return (
    <p className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">
      Sélectionne encore {missingCompatibleComponents.join(", ")} pour
      compléter toutes les vérifications.
    </p>
  );
}

export function FrameMotorPropellerBuilder({
  frames,
  motors,
  propellers,
  batteries,
  escs,
  flightControllers,
  radioReceivers,
  videoTransmitters,
  gpsModules,
  buzzers,
  fpvCameras,
  videoAntennas,
}: FrameMotorPropellerBuilderProps) {
  const [selectedFrameId, setSelectedFrameId] = useState("");
  const [selectedPropellerId, setSelectedPropellerId] = useState("");
  const [selectedMotorId, setSelectedMotorId] = useState("");
  const [selectedBatteryId, setSelectedBatteryId] = useState("");
  const [selectedEscId, setSelectedEscId] = useState("");
  const [selectedFlightControllerId, setSelectedFlightControllerId] =
    useState("");
  const [selectedRadioReceiverId, setSelectedRadioReceiverId] =
    useState("");
  const [selectedVideoTransmitterId, setSelectedVideoTransmitterId] =
    useState("");
  const [selectedGpsModuleId, setSelectedGpsModuleId] = useState("");
  const [selectedBuzzerId, setSelectedBuzzerId] = useState("");
  const [selectedFpvCameraId, setSelectedFpvCameraId] = useState("");
  const [selectedVideoAntennaId, setSelectedVideoAntennaId] = useState("");

  const selectedFrame = frames.find((frame) => frame.id === selectedFrameId);
  const selectedPropeller = propellers.find(
    (propeller) => propeller.id === selectedPropellerId,
  );
  const selectedMotor = motors.find((motor) => motor.id === selectedMotorId);
  const batteryStepState = getBatteryStepState({
    selectedMotor,
    batteries,
    selectedBatteryId,
  });
  const selectedBattery = batteryStepState.selectedBattery;
  const escStepState = getEscStepState({
    selectedBattery,
    escs,
    selectedEscId,
  });
  const selectedEsc = escStepState.selectedEsc;
  const flightControllerStepState = getFlightControllerStepState({
    selectedBattery,
    selectedEsc,
    flightControllers,
    selectedFlightControllerId,
  });
  const selectedFlightController =
    flightControllerStepState.selectedFlightController;
  const radioReceiverStepState = getRadioReceiverStepState({
    selectedFlightController,
    radioReceivers,
    selectedRadioReceiverId,
  });
  const selectedRadioReceiver =
    radioReceiverStepState.selectedRadioReceiver;
  const videoTransmitterStepState = getVideoTransmitterStepState({
    selectedBattery,
    selectedFlightController,
    selectedRadioReceiver,
    videoTransmitters,
    selectedVideoTransmitterId,
  });
  const selectedVideoTransmitter =
    videoTransmitterStepState.selectedVideoTransmitter;
  const gpsModuleStepState = getGpsModuleStepState({
    selectedFlightController,
    selectedRadioReceiver,
    selectedVideoTransmitter,
    gpsModules,
    selectedGpsModuleId,
  });
  const selectedGpsModule = gpsModuleStepState.selectedGpsModule;
  const buzzerStepState = getBuzzerStepState({
    selectedBattery,
    buzzers,
    selectedBuzzerId,
  });
  const selectedBuzzer = buzzerStepState.selectedBuzzer;
  const fpvCameraStepState = getFpvCameraStepState({
    selectedVideoTransmitter,
    fpvCameras,
    selectedFpvCameraId,
  });
  const selectedFpvCamera = fpvCameraStepState.selectedFpvCamera;
  const videoAntennaStepState = getVideoAntennaStepState({
    selectedVideoTransmitter,
    videoAntennas,
    selectedVideoAntennaId,
  });
  const selectedVideoAntenna =
    videoAntennaStepState.selectedVideoAntenna;

  const currentSelection = {
    frameId: selectedFrameId,
    propellerId: selectedPropellerId,
    motorId: selectedMotorId,
    batteryId: selectedBatteryId,
    fcEscStackId: "",
    escId: selectedEscId,
    flightControllerId: selectedFlightControllerId,
    radioReceiverId: selectedRadioReceiverId,
    videoTransmitterId: selectedVideoTransmitterId,
    gpsModuleId: selectedGpsModuleId,
    buzzerId: selectedBuzzerId,
    fpvCameraId: selectedFpvCameraId,
    videoAntennaId: selectedVideoAntennaId,
  };

  const handleFrameChange = (frameId: string) => {
    const nextSelection = updateSelectionAfterFrameChange(
      currentSelection,
      frameId,
    );

    setSelectedFrameId(nextSelection.frameId);
    setSelectedMotorId(nextSelection.motorId);
    setSelectedBatteryId(nextSelection.batteryId);
    setSelectedEscId(nextSelection.escId);
    setSelectedFlightControllerId(nextSelection.flightControllerId);
    setSelectedRadioReceiverId(nextSelection.radioReceiverId);
    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handlePropellerChange = (propellerId: string) => {
    const nextSelection = updateSelectionAfterPropellerChange(
      currentSelection,
      propellerId,
    );

    setSelectedPropellerId(nextSelection.propellerId);
    setSelectedMotorId(nextSelection.motorId);
    setSelectedBatteryId(nextSelection.batteryId);
    setSelectedEscId(nextSelection.escId);
    setSelectedFlightControllerId(nextSelection.flightControllerId);
    setSelectedRadioReceiverId(nextSelection.radioReceiverId);
    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleMotorChange = (motorId: string) => {
    const nextSelection = updateSelectionAfterMotorChange(
      currentSelection,
      motorId,
    );

    setSelectedMotorId(nextSelection.motorId);
    setSelectedBatteryId(nextSelection.batteryId);
    setSelectedEscId(nextSelection.escId);
    setSelectedFlightControllerId(nextSelection.flightControllerId);
    setSelectedRadioReceiverId(nextSelection.radioReceiverId);
    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleBatterySelect = (batteryId: string) => {
    const nextSelection = updateSelectionAfterBatteryChange(
      currentSelection,
      batteryId,
    );

    setSelectedBatteryId(nextSelection.batteryId);
    setSelectedEscId(nextSelection.escId);
    setSelectedFlightControllerId(nextSelection.flightControllerId);
    setSelectedRadioReceiverId(nextSelection.radioReceiverId);
    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleEscSelect = (escId: string) => {
    const nextSelection = updateSelectionAfterEscChange(
      currentSelection,
      escId,
    );

    setSelectedEscId(nextSelection.escId);
    setSelectedFlightControllerId(nextSelection.flightControllerId);
    setSelectedRadioReceiverId(nextSelection.radioReceiverId);
    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleFlightControllerSelect = (flightControllerId: string) => {
    const nextSelection = updateSelectionAfterFlightControllerChange(
      currentSelection,
      flightControllerId,
    );

    setSelectedFlightControllerId(nextSelection.flightControllerId);
    setSelectedRadioReceiverId(nextSelection.radioReceiverId);
    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleRadioReceiverSelect = (radioReceiverId: string) => {
    const nextSelection = updateSelectionAfterRadioReceiverChange(
      currentSelection,
      radioReceiverId,
    );

    setSelectedRadioReceiverId(nextSelection.radioReceiverId);
    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleVideoTransmitterSelect = (videoTransmitterId: string) => {
    const nextSelection = updateSelectionAfterVideoTransmitterChange(
      currentSelection,
      videoTransmitterId,
    );

    setSelectedVideoTransmitterId(nextSelection.videoTransmitterId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleGpsModuleSelect = (gpsModuleId: string) => {
    const nextSelection = updateSelectionAfterGpsModuleChange(
      currentSelection,
      gpsModuleId,
    );

    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleBuzzerSelect = (buzzerId: string) => {
    const nextSelection = updateSelectionAfterBuzzerChange(
      currentSelection,
      buzzerId,
    );

    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleFpvCameraSelect = (fpvCameraId: string) => {
    const nextSelection = updateSelectionAfterFpvCameraChange(
      currentSelection,
      fpvCameraId,
    );

    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const handleVideoAntennaSelect = (videoAntennaId: string) => {
    const nextSelection = updateSelectionAfterVideoAntennaChange(
      currentSelection,
      videoAntennaId,
    );

    setSelectedGpsModuleId(nextSelection.gpsModuleId);
    setSelectedBuzzerId(nextSelection.buzzerId);
    setSelectedFpvCameraId(nextSelection.fpvCameraId);
    setSelectedVideoAntennaId(nextSelection.videoAntennaId);
  };

  const framePropellerResult =
    selectedFrame && selectedPropeller
      ? checkFramePropellerCompatibility(
          selectedFrame.specifications,
          selectedPropeller.specifications,
        )
      : null;
  const frameMotorResult =
    selectedFrame && selectedMotor
      ? checkFrameMotorCompatibility(
          selectedFrame.specifications,
          selectedMotor.specifications,
        )
      : null;
  const motorPropellerResult =
    selectedMotor && selectedPropeller
      ? checkMotorPropellerCompatibility(
          selectedMotor.specifications,
          selectedPropeller.specifications,
        )
      : null;
  const motorBatteryResult =
    selectedMotor && selectedBattery
      ? checkMotorBatteryCompatibility(
          selectedMotor.specifications,
          selectedBattery.specifications,
        )
      : null;
  const batteryEscResult =
    selectedBattery && selectedEsc
      ? checkBatteryEscCompatibility(
          selectedBattery.specifications,
          selectedEsc.specifications,
        )
      : null;
  const batteryFlightControllerResult =
    selectedBattery && selectedFlightController
      ? checkBatteryFlightControllerCompatibility(
          selectedBattery.specifications,
          selectedFlightController.specifications,
        )
      : null;
  const escFlightControllerResult =
    selectedEsc && selectedFlightController
      ? checkEscFlightControllerCompatibility(
          selectedEsc.specifications,
          selectedFlightController.specifications,
        )
      : null;
  const flightControllerRadioReceiverResult =
    selectedFlightController && selectedRadioReceiver
      ? checkFlightControllerRadioReceiverCompatibility(
          selectedFlightController.specifications,
          selectedRadioReceiver.specifications,
        )
      : null;
  const batteryVideoTransmitterResult =
    selectedBattery && selectedVideoTransmitter
      ? checkBatteryVideoTransmitterCompatibility(
          selectedBattery.specifications,
          selectedVideoTransmitter.specifications,
        )
      : null;
  const batteryBuzzerResult = getBatteryBuzzerCompatibilityResult({
    selectedBattery,
    selectedBuzzer,
  });
  const uartBudgetCompatibilityResult = getUartBudgetCompatibilityResult({
    selectedFlightController,
    selectedRadioReceiver,
    selectedVideoTransmitter,
    selectedGpsModule,
  });
  const videoTransmitterFpvCameraResult =
    selectedVideoTransmitter && selectedFpvCamera
      ? checkVideoTransmitterFpvCameraCompatibility(
          selectedVideoTransmitter.specifications,
          selectedFpvCamera.specifications,
        )
      : null;
  const videoTransmitterVideoAntennaResult =
    selectedVideoTransmitter && selectedVideoAntenna
      ? checkVideoTransmitterVideoAntennaCompatibility(
          selectedVideoTransmitter.specifications,
          selectedVideoAntenna.specifications,
        )
      : null;

  const relationResults: NamedCompatibilityResult[] = [];

  if (framePropellerResult) {
    relationResults.push({
      name: "Frame - hélice",
      result: framePropellerResult,
    });
  }

  if (frameMotorResult) {
    relationResults.push({
      name: "Frame - moteur",
      result: frameMotorResult,
    });
  }

  if (motorPropellerResult) {
    relationResults.push({
      name: "Moteur - hélice",
      result: motorPropellerResult,
    });
  }

  if (motorBatteryResult) {
    relationResults.push({
      name: "Moteur - batterie",
      result: motorBatteryResult,
    });
  }

  if (batteryEscResult) {
    relationResults.push({
      name: "Batterie - ESC",
      result: batteryEscResult,
    });
  }

  if (batteryFlightControllerResult) {
    relationResults.push({
      name: "Batterie - Contrôleur de vol",
      result: batteryFlightControllerResult,
    });
  }

  if (escFlightControllerResult) {
    relationResults.push({
      name: "ESC - Contrôleur de vol",
      result: escFlightControllerResult,
    });
  }

  if (flightControllerRadioReceiverResult) {
    relationResults.push({
      name: "Contrôleur de vol - Récepteur radio",
      result: flightControllerRadioReceiverResult,
    });
  }

  if (batteryVideoTransmitterResult) {
    relationResults.push({
      name: "Batterie - Émetteur vidéo",
      result: batteryVideoTransmitterResult,
    });
  }

  if (batteryBuzzerResult) {
    relationResults.push(batteryBuzzerResult);
  }

  if (uartBudgetCompatibilityResult) {
    relationResults.push(uartBudgetCompatibilityResult);
  }

  if (videoTransmitterFpvCameraResult) {
    relationResults.push({
      name: "Émetteur vidéo - Caméra FPV",
      result: videoTransmitterFpvCameraResult,
    });
  }

  if (videoTransmitterVideoAntennaResult) {
    relationResults.push({
      name: "Émetteur vidéo - Antenne vidéo",
      result: videoTransmitterVideoAntennaResult,
    });
  }

  const hasFrames = frames.length > 0;
  const hasMotors = motors.length > 0;
  const hasPropellers = propellers.length > 0;
  const configurationCompleteness = getBuilderConfigurationCompleteness({
    fcEscStackId: currentSelection.fcEscStackId,
    selectedFrame,
    selectedMotor,
    selectedPropeller,
    selectedBattery,
    selectedEsc,
    selectedFlightController,
    selectedRadioReceiver,
    selectedVideoTransmitter,
    selectedGpsModule,
    selectedBuzzer,
    selectedFpvCamera,
    selectedVideoAntenna,
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
      <section className="rounded-md border border-zinc-200 bg-white p-5">
        <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
          Sélections
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Choisis une frame, une hélice, un moteur, une batterie, un ESC et un
          contrôleur de vol, puis un récepteur radio, un émetteur vidéo, un
          module GPS, un buzzer, une caméra FPV et une antenne vidéo. Le résultat global
          compose uniquement les règles de compatibilité existantes.
        </p>

        <div className="mt-6 grid gap-5">
          <SelectField
            id="builder-frame-select"
            label={BUILDER_SELECTION_STEPS[0]}
            value={selectedFrameId}
            onChange={handleFrameChange}
            disabled={!hasFrames}
            placeholder="Choisir une frame"
            emptyLabel="Aucune frame disponible"
          >
            {frames.map((frame) => (
              <option key={frame.id} value={frame.id}>
                {formatOptionLabel(frame)}
              </option>
            ))}
          </SelectField>
          {!hasFrames ? (
            <EmptyNotice>
              La catégorie frame existe, mais aucun composant n’est disponible
              pour le configurateur.
            </EmptyNotice>
          ) : null}

          <SelectField
            id="builder-propeller-select"
            label={BUILDER_SELECTION_STEPS[1]}
            value={selectedPropellerId}
            onChange={handlePropellerChange}
            disabled={!hasPropellers}
            placeholder="Choisir une hélice"
            emptyLabel="Aucune hélice disponible"
          >
            {propellers.map((propeller) => (
              <option key={propeller.id} value={propeller.id}>
                {formatOptionLabel(propeller)}
              </option>
            ))}
          </SelectField>
          {!hasPropellers ? (
            <EmptyNotice>
              La catégorie propeller existe, mais aucune hélice n’est disponible
              pour le configurateur.
            </EmptyNotice>
          ) : null}

          <SelectField
            id="builder-motor-select"
            label={BUILDER_SELECTION_STEPS[2]}
            value={selectedMotorId}
            onChange={handleMotorChange}
            disabled={!hasMotors}
            placeholder="Choisir un moteur"
            emptyLabel="Aucun moteur disponible"
          >
            {motors.map((motor) => (
              <option key={motor.id} value={motor.id}>
                {formatOptionLabel(motor)}
              </option>
            ))}
          </SelectField>
          {!hasMotors ? (
            <EmptyNotice>
              La catégorie motor existe, mais aucun moteur n’est disponible pour
              le configurateur.
            </EmptyNotice>
          ) : null}

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[3]}
            </h3>
            {batteryStepState.message ? (
              <EmptyNotice>{batteryStepState.message}</EmptyNotice>
            ) : null}
            {batteryStepState.batteryOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {batteryStepState.batteryOptions.map((option) => (
                  <BatteryOptionCard
                    key={option.battery.id}
                    option={option}
                    isSelected={
                      selectedBatteryId === option.battery.id &&
                      option.isCompatible
                    }
                    onSelect={handleBatterySelect}
                  />
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[4]}
            </h3>
            {escStepState.message ? (
              <EmptyNotice>{escStepState.message}</EmptyNotice>
            ) : null}
            {escStepState.escOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {escStepState.escOptions.map((option) => (
                  <EscOptionCard
                    key={option.esc.id}
                    option={option}
                    isSelected={
                      selectedEscId === option.esc.id &&
                      option.isCompatible
                    }
                    onSelect={handleEscSelect}
                  />
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[5]}
            </h3>
            {flightControllerStepState.message ? (
              <EmptyNotice>{flightControllerStepState.message}</EmptyNotice>
            ) : null}
            {flightControllerStepState.flightControllerOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {flightControllerStepState.flightControllerOptions.map(
                  (option) => (
                    <FlightControllerOptionCard
                      key={option.flightController.id}
                      option={option}
                      isSelected={
                        selectedFlightControllerId ===
                          option.flightController.id && option.isCompatible
                      }
                      onSelect={handleFlightControllerSelect}
                    />
                  ),
                )}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[6]}
            </h3>
            {radioReceiverStepState.message ? (
              <EmptyNotice>{radioReceiverStepState.message}</EmptyNotice>
            ) : null}
            {radioReceiverStepState.radioReceiverOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {radioReceiverStepState.radioReceiverOptions.map(
                  (option) => (
                    <RadioReceiverOptionCard
                      key={option.radioReceiver.id}
                      option={option}
                      isSelected={
                        selectedRadioReceiverId ===
                          option.radioReceiver.id && option.isCompatible
                      }
                      onSelect={handleRadioReceiverSelect}
                    />
                  ),
                )}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[7]}
            </h3>
            {videoTransmitterStepState.message ? (
              <EmptyNotice>{videoTransmitterStepState.message}</EmptyNotice>
            ) : null}
            {videoTransmitterStepState.videoTransmitterOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {videoTransmitterStepState.videoTransmitterOptions.map(
                  (option) => (
                    <VideoTransmitterOptionCard
                      key={option.videoTransmitter.id}
                      option={option}
                      isSelected={
                        selectedVideoTransmitterId ===
                          option.videoTransmitter.id && option.isCompatible
                      }
                      onSelect={handleVideoTransmitterSelect}
                    />
                  ),
                )}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[8]}
            </h3>
            {gpsModuleStepState.message ? (
              <EmptyNotice>{gpsModuleStepState.message}</EmptyNotice>
            ) : null}
            {gpsModuleStepState.gpsModuleOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {gpsModuleStepState.gpsModuleOptions.map((option) => (
                  <GpsModuleOptionCard
                    key={option.gpsModule.id}
                    option={option}
                    isSelected={
                      selectedGpsModuleId === option.gpsModule.id &&
                      option.isCompatible
                    }
                    onSelect={handleGpsModuleSelect}
                  />
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[9]}
            </h3>
            {buzzerStepState.message ? (
              <EmptyNotice>{buzzerStepState.message}</EmptyNotice>
            ) : null}
            {buzzerStepState.buzzerOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {buzzerStepState.buzzerOptions.map((option) => (
                  <BuzzerOptionCard
                    key={option.buzzer.id}
                    option={option}
                    isSelected={
                      selectedBuzzerId === option.buzzer.id &&
                      option.isCompatible
                    }
                    onSelect={handleBuzzerSelect}
                  />
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[10]}
            </h3>
            {fpvCameraStepState.message ? (
              <EmptyNotice>{fpvCameraStepState.message}</EmptyNotice>
            ) : null}
            {fpvCameraStepState.fpvCameraOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {fpvCameraStepState.fpvCameraOptions.map((option) => (
                  <FpvCameraOptionCard
                    key={option.fpvCamera.id}
                    option={option}
                    isSelected={
                      selectedFpvCameraId === option.fpvCamera.id &&
                      option.isCompatible
                    }
                    onSelect={handleFpvCameraSelect}
                  />
                ))}
              </div>
            ) : null}
          </section>

          <section>
            <h3 className="text-sm font-semibold text-zinc-700">
              {BUILDER_SELECTION_STEPS[11]}
            </h3>
            {videoAntennaStepState.message ? (
              <EmptyNotice>{videoAntennaStepState.message}</EmptyNotice>
            ) : null}
            {videoAntennaStepState.videoAntennaOptions.length > 0 ? (
              <div className="mt-3 grid gap-3">
                {videoAntennaStepState.videoAntennaOptions.map((option) => (
                  <VideoAntennaOptionCard
                    key={option.videoAntenna.id}
                    option={option}
                    isSelected={
                      selectedVideoAntennaId === option.videoAntenna.id &&
                      option.isCompatible
                    }
                    onSelect={handleVideoAntennaSelect}
                  />
                ))}
              </div>
            ) : null}
          </section>
        </div>
      </section>

      <section
        aria-live="polite"
        className="flex flex-col gap-4 rounded-md border border-zinc-200 bg-white p-5"
      >
        <div>
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Résultats
          </h2>
          <p className="mt-3 text-sm leading-6 text-zinc-700">
            {relationResults.length === 0
              ? "Sélectionne les composants pour afficher les vérifications disponibles."
              : "Les vérifications disponibles sont calculées à partir des composants déjà sélectionnés."}
          </p>
        </div>

        {configurationCompleteness.isComplete ? (
          <GlobalResult results={relationResults} />
        ) : null}

        {relationResults.map((relationResult) => (
          <CompatibilityCard
            key={relationResult.name}
            name={relationResult.name}
            result={relationResult.result}
          />
        ))}

        <MissingSelections
          missingCompatibleComponents={
            configurationCompleteness.missingCompatibleComponents
          }
        />
      </section>

      <div className="grid gap-6 lg:col-span-2 xl:grid-cols-12">
        {selectedFrame ? (
          <FrameSummary frame={selectedFrame} />
        ) : (
          <EmptySummary title="Frame sélectionnée" />
        )}

        {selectedPropeller ? (
          <PropellerSummary propeller={selectedPropeller} />
        ) : (
          <EmptySummary title="Hélice sélectionnée" />
        )}

        {selectedMotor ? (
          <MotorSummary motor={selectedMotor} />
        ) : (
          <EmptySummary title="Moteur sélectionné" />
        )}

        {selectedBattery ? (
          <BatterySummary battery={selectedBattery} />
        ) : (
          <EmptySummary title="Batterie sélectionnée" />
        )}

        {selectedEsc ? (
          <EscSummary esc={selectedEsc} />
        ) : (
          <EmptySummary title="ESC sélectionné" />
        )}

        {selectedFlightController ? (
          <FlightControllerSummary
            flightController={selectedFlightController}
          />
        ) : (
          <EmptySummary title="Contrôleur de vol sélectionné" />
        )}

        {selectedRadioReceiver ? (
          <RadioReceiverSummary radioReceiver={selectedRadioReceiver} />
        ) : (
          <EmptySummary title="Récepteur radio sélectionné" />
        )}

        {selectedVideoTransmitter ? (
          <VideoTransmitterSummary
            videoTransmitter={selectedVideoTransmitter}
          />
        ) : (
          <EmptySummary title="Émetteur vidéo sélectionné" />
        )}

        {selectedGpsModule ? (
          <GpsModuleSummary gpsModule={selectedGpsModule} />
        ) : (
          <EmptySummary title="Module GPS sélectionné" />
        )}

        {selectedBuzzer ? (
          <BuzzerSummary buzzer={selectedBuzzer} />
        ) : (
          <EmptySummary title="Buzzer sélectionné" />
        )}

        {selectedFpvCamera ? (
          <FpvCameraSummary fpvCamera={selectedFpvCamera} />
        ) : (
          <EmptySummary title="Caméra FPV sélectionnée" />
        )}

        {selectedVideoAntenna ? (
          <VideoAntennaSummary videoAntenna={selectedVideoAntenna} />
        ) : (
          <EmptySummary title="Antenne vidéo sélectionnée" />
        )}
      </div>
    </div>
  );
}
