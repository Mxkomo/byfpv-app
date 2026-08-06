import type { ReactNode } from "react";
import Link from "next/link";
import {
  getBatteries,
  type CatalogBattery,
} from "@/features/catalog/get-batteries";
import { getBuzzers, type CatalogBuzzer } from "@/features/catalog/get-buzzers";
import { getEscs, type CatalogEsc } from "@/features/catalog/get-escs";
import {
  getFlightControllers,
  type CatalogFlightController,
} from "@/features/catalog/get-flight-controllers";
import {
  getFpvCameras,
  type CatalogFpvCamera,
} from "@/features/catalog/get-fpv-cameras";
import {
  getGpsModules,
  type CatalogGpsModule,
} from "@/features/catalog/get-gps-modules";
import { getFrames, type CatalogFrame } from "@/features/catalog/get-frames";
import { getMotors, type CatalogMotor } from "@/features/catalog/get-motors";
import {
  getPropellers,
  type CatalogPropeller,
} from "@/features/catalog/get-propellers";
import {
  getRadioReceivers,
  type CatalogRadioReceiver,
} from "@/features/catalog/get-radio-receivers";
import {
  getVideoTransmitters,
  type CatalogVideoTransmitter,
} from "@/features/catalog/get-video-transmitters";
import {
  getVideoAntennas,
  type CatalogVideoAntenna,
} from "@/features/catalog/get-video-antennas";
import {
  getFcEscStacks,
} from "@/features/catalog/get-fc-esc-stacks";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { createBuilderComponentDetailPath } from "@/app/builder/builder-component-detail";
import {
  FcEscStackCatalogCard,
  getActiveFcEscStacks,
} from "./fc-esc-stack-catalog-card";

function CatalogDetailLink({ href }: { href: string | null }) {
  return (
    <Link
      href={href ?? "#"}
      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--byfpv-text)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] transition-colors hover:bg-[var(--byfpv-surface-raised)]"
    >
      Voir la fiche
    </Link>
  );
}

function formatList(values: string[] | number[], unit?: string) {
  return values.map((value) => `${value}${unit ? ` ${unit}` : ""}`).join(", ");
}

function formatNullableList(values: number[] | null, unit?: string) {
  return values === null ? "Non communiqué" : formatList(values, unit);
}

function formatCount(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function formatBoolean(value: boolean | null) {
  return value === null ? "Non communiqué" : value ? "Oui" : "Non";
}

function formatNullableText(value: string | null) {
  return value ?? "Non communiqué";
}

function formatNullableUnit(value: number | null, unit: string) {
  return value === null ? "Non communiqué" : `${value} ${unit}`;
}

function formatNullableNumber(value: number | null) {
  return value === null ? "Non communiqué" : String(value);
}

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}-${maxVolts} V`;
}

function formatGpsVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}–${maxVolts} V`;
}

function formatDischargeRate(value: number | null) {
  return value === null ? "Non communiqué" : `${value}C`;
}

function formatBatteryCellRange(minCells: number, maxCells: number) {
  return `${minCells}–${maxCells}S`;
}

function CatalogImage({
  imageUrl,
  label,
  emptyLabel,
}: {
  imageUrl: string | null;
  label: string;
  emptyLabel: string;
}) {
  return (
    <div
      className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
      role={imageUrl ? "img" : undefined}
      aria-label={imageUrl ? label : undefined}
      style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : {}}
    >
      {imageUrl ? <span className="sr-only">{label}</span> : emptyLabel}
    </div>
  );
}

function CatalogSection({
  title,
  description,
  countLabel,
  emptyTitle,
  emptyDescription,
  isEmpty,
  children,
}: {
  title: string;
  description: string;
  countLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  isEmpty: boolean;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
          {title}
        </h2>
        <p className="max-w-3xl text-base leading-7 text-zinc-700">
          {description}
        </p>
        <p className="text-sm font-semibold text-zinc-600">{countLabel}</p>
      </header>

      {isEmpty ? (
        <div className="rounded-md border border-zinc-200 bg-white p-6">
          <h3 className="text-xl font-bold tracking-normal text-zinc-950">
            {emptyTitle}
          </h3>
          <p className="mt-3 text-base leading-7 text-zinc-700">
            {emptyDescription}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {children}
        </div>
      )}
    </section>
  );
}

function FrameCard({ frame }: { frame: CatalogFrame }) {
  const specifications = frame.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={frame.imageUrl}
        label={`Image de la frame ${frame.brand} ${frame.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">{frame.brand}</p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {frame.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Empattement</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.wheelbase_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Hélices max.</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.max_prop_size_inches} pouces
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids frame</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.frame_weight_grams, "g")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Format</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.frame_format)}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Montage moteurs</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatList(specifications.motor_mount_patterns_mm, "mm")}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Montage stack</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatList(specifications.stack_mount_patterns_mm, "mm")}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Largeurs caméra</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableList(specifications.camera_widths_mm, "mm")}
            </dd>
          </div>
        </dl>
        <CatalogDetailLink href={createBuilderComponentDetailPath("frame", frame.slug)} />
      </div>
    </article>
  );
}

function MotorCard({ motor }: { motor: CatalogMotor }) {
  const specifications = motor.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={motor.imageUrl}
        label={`Image du moteur ${motor.brand} ${motor.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">{motor.brand}</p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {motor.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Stator</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.stator_width_mm} x{" "}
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
          <div>
            <dt className="font-medium text-zinc-500">Axe</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.shaft_diameter_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids moteur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.motor_weight_grams} g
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
        <CatalogDetailLink href={createBuilderComponentDetailPath("motor", motor.slug)} />
      </div>
    </article>
  );
}

function PropellerCard({ propeller }: { propeller: CatalogPropeller }) {
  const specifications = propeller.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={propeller.imageUrl}
        label={`Image de l'hélice ${propeller.brand} ${propeller.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {propeller.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {propeller.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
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
          <div>
            <dt className="font-medium text-zinc-500">Pales</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.blade_count}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Trou d’axe</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.shaft_hole_mm, "mm")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Moyeu</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.hub_thickness_mm, "mm")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Matériau</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.material}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Type de montage</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.mount_type)}
            </dd>
          </div>
        </dl>
        <CatalogDetailLink href={createBuilderComponentDetailPath("propeller", propeller.slug)} />
      </div>
    </article>
  );
}

function BatteryCard({ battery }: { battery: CatalogBattery }) {
  const specifications = battery.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={battery.imageUrl}
        label={`Image de la batterie ${battery.brand} ${battery.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {battery.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {battery.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Chimie</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.chemistry}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Cellules</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.cell_count}S
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Capacité</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.capacity_mah} mAh
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Décharge continue</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatDischargeRate(specifications.continuous_discharge_c)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Décharge burst</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatDischargeRate(specifications.burst_discharge_c)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Connecteur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.connector_type}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Poids batterie</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.battery_weight_grams} g
            </dd>
          </div>
        </dl>
        <CatalogDetailLink href={createBuilderComponentDetailPath("battery", battery.slug)} />
      </div>
    </article>
  );
}

function EscCard({ esc }: { esc: CatalogEsc }) {
  const specifications = esc.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={esc.imageUrl}
        label={`Image de l'ESC ${esc.brand} ${esc.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">{esc.brand}</p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {esc.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.esc_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Sorties moteur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.motor_output_count}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Courant continu</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.continuous_current_amps} A
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Courant burst</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.burst_current_amps} A
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Batterie</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.min_battery_cells}S-
              {specifications.max_battery_cells}S
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Montage</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.mount_pattern_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Firmware</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.firmware}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Connecteur alim.</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.power_connector_type}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Poids ESC</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.esc_weight_grams} g
            </dd>
          </div>
        </dl>
        <CatalogDetailLink href={createBuilderComponentDetailPath("esc", esc.slug)} />
      </div>
    </article>
  );
}

function FlightControllerCard({
  flightController,
}: {
  flightController: CatalogFlightController;
}) {
  const specifications = flightController.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={flightController.imageUrl}
        label={`Image du contrôleur de vol ${flightController.brand} ${flightController.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {flightController.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {flightController.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.controller_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">MCU</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.mcu}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Gyroscope</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.gyro}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">UART</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.uart_count}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Sorties moteur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.motor_output_count}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Batterie</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.min_battery_cells}S-
              {specifications.max_battery_cells}S
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Montage</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.mount_pattern_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Firmware</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.firmware}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">OSD</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.has_osd)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Blackbox</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.blackbox_storage_mb} Mo
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Baromètre</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.has_barometer)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids FC</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.fc_weight_grams} g
            </dd>
          </div>
        </dl>
        <CatalogDetailLink
          href={createBuilderComponentDetailPath(
            "flight-controller",
            flightController.slug,
          )}
        />
      </div>
    </article>
  );
}

function RadioReceiverCard({
  radioReceiver,
}: {
  radioReceiver: CatalogRadioReceiver;
}) {
  const specifications = radioReceiver.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={radioReceiver.imageUrl}
        label={`Image du récepteur radio ${radioReceiver.brand} ${radioReceiver.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {radioReceiver.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {radioReceiver.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.receiver_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Protocole radio</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.radio_protocol}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Bande de fréquence</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.frequency_band}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Connexion FC</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.fc_connection}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">UART requis</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.uart_count_required}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Télémétrie</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.telemetry_supported)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Diversité</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.diversity_type)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Antennes</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.antenna_count}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Tension</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatVoltageRange(
                specifications.min_input_voltage_volts,
                specifications.max_input_voltage_volts,
              )}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Failsafe</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.failsafe_supported)}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Poids récepteur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.receiver_weight_grams} g
            </dd>
          </div>
        </dl>
        <CatalogDetailLink
          href={createBuilderComponentDetailPath(
            "radio-receiver",
            radioReceiver.slug,
          )}
        />
      </div>
    </article>
  );
}

function VideoTransmitterCard({
  videoTransmitter,
}: {
  videoTransmitter: CatalogVideoTransmitter;
}) {
  const specifications = videoTransmitter.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={videoTransmitter.imageUrl}
        label={`Image de l'émetteur vidéo ${videoTransmitter.brand} ${videoTransmitter.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {videoTransmitter.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {videoTransmitter.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.transmitter_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Système vidéo</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.video_system}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Bande de fréquence</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.frequency_band}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Canaux</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.channel_count}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Batterie</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.min_battery_cells === null ||
              specifications.max_battery_cells === null
                ? "Non communiqué"
                : `${specifications.min_battery_cells}S-${specifications.max_battery_cells}S`}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Puissance max.</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.max_output_power_mw} mW
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Connexion FC</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.fc_connection)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">UART requis</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableNumber(specifications.uart_count_required)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Connecteur antenne</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.antenna_connector)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Mode pit</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.pit_mode_supported)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Microphone</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.microphone_supported)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids VTX</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.vtx_weight_grams, "g")}
            </dd>
          </div>
        </dl>
        <CatalogDetailLink
          href={createBuilderComponentDetailPath(
            "video-transmitter",
            videoTransmitter.slug,
          )}
        />
      </div>
    </article>
  );
}

function GpsModuleCard({ gpsModule }: { gpsModule: CatalogGpsModule }) {
  const specifications = gpsModule.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={gpsModule.imageUrl}
        label={`Image du module GPS ${gpsModule.brand} ${gpsModule.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {gpsModule.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {gpsModule.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.module_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Connexion FC</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.fc_connection}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">UART requis</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.uart_count_required} UART
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Constellations</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.supported_constellations}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Mise à jour</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.update_rate_hz} Hz
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Précision</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.position_accuracy_meters} m
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Démarrage à froid</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.cold_start_time_seconds} s
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Démarrage à chaud</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.hot_start_time_seconds} s
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Tension</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatGpsVoltageRange(
                specifications.min_input_voltage_volts,
                specifications.max_input_voltage_volts,
              )}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Compas</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.compass_supported)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Antenne GPS</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.antenna_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids GPS</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.gps_weight_grams} g
            </dd>
          </div>
        </dl>
        <CatalogDetailLink
          href={createBuilderComponentDetailPath("gps-module", gpsModule.slug)}
        />
      </div>
    </article>
  );
}

function BuzzerCard({ buzzer }: { buzzer: CatalogBuzzer }) {
  const specifications = buzzer.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={buzzer.imageUrl}
        label={`Image du buzzer ${buzzer.brand} ${buzzer.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {buzzer.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {buzzer.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.buzzer_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Alimentation</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.power_source}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Cellules batterie</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBatteryCellRange(
                specifications.min_battery_cells,
                specifications.max_battery_cells,
              )}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Interface commande</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.control_interface}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">
              Alimentation autonome
            </dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.self_powered)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Batterie secours</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.backup_battery_capacity_mah} mAh
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Autonomie secours</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.backup_runtime_minutes} min
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Niveau sonore</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.sound_level_db} dB
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Alarme modèle perdu</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.lost_model_alarm_supported)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Alarme tension basse</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.low_voltage_alarm_supported)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Montage</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.mounting_style}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids buzzer</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.buzzer_weight_grams} g
            </dd>
          </div>
        </dl>
        <CatalogDetailLink
          href={createBuilderComponentDetailPath("buzzer", buzzer.slug)}
        />
      </div>
    </article>
  );
}

function FpvCameraCard({ fpvCamera }: { fpvCamera: CatalogFpvCamera }) {
  const specifications = fpvCamera.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={fpvCamera.imageUrl}
        label={`Image de la caméra FPV ${fpvCamera.brand} ${fpvCamera.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {fpvCamera.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {fpvCamera.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.camera_type)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Système vidéo</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.video_system}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Capteur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.sensor_type)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Ratio d’image</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.aspect_ratio}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Résolution</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.video_resolution}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Images par seconde</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.frame_rate_fps, "fps")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Champ de vision</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.field_of_view_degrees === null
                ? "Non communiqué"
                : `${specifications.field_of_view_degrees}°`}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Tension</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatVoltageRange(
                specifications.min_input_voltage_volts,
                specifications.max_input_voltage_volts,
              )}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Format</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableText(specifications.camera_format)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Largeur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.camera_width_mm, "mm")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Faible luminosité</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.low_light_supported)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids caméra</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.camera_weight_grams, "g")}
            </dd>
          </div>
        </dl>
        <CatalogDetailLink
          href={createBuilderComponentDetailPath("fpv-camera", fpvCamera.slug)}
        />
      </div>
    </article>
  );
}

function VideoAntennaCard({
  videoAntenna,
}: {
  videoAntenna: CatalogVideoAntenna;
}) {
  const specifications = videoAntenna.specifications;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-md border border-zinc-200 bg-white">
      <CatalogImage
        imageUrl={videoAntenna.imageUrl}
        label={`Image de l'antenne vidéo ${videoAntenna.brand} ${videoAntenna.model}`}
        emptyLabel="Image à venir"
      />

      <div className="flex flex-1 flex-col gap-5 p-5">
        <header>
          <p className="text-sm font-semibold text-zinc-500">
            {videoAntenna.brand}
          </p>
          <h3 className="mt-1 line-clamp-2 text-xl font-bold tracking-normal text-zinc-950">
            {videoAntenna.model}
          </h3>
        </header>

        <dl className="mt-auto grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Type</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.antenna_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Bande de fréquence</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.frequency_band}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Polarisation</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.polarization}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Connecteur</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.connector_type}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Gain</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.gain_dbi} dBi
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Impédance</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.impedance_ohms, "Ω")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">VSWR</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableNumber(specifications.vswr)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">
              Puissance d’entrée max.
            </dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.max_input_power_watts} W
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Longueur de câble</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.cable_length_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Longueur antenne</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.antenna_length_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Montage</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.mounting_style}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Intempéries</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatBoolean(specifications.weather_resistant)}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-medium text-zinc-500">Poids antenne</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.antenna_weight_grams} g
            </dd>
          </div>
        </dl>
        <CatalogDetailLink
          href={createBuilderComponentDetailPath(
            "video-antenna",
            videoAntenna.slug,
          )}
        />
      </div>
    </article>
  );
}

export default async function ComponentsPage() {
  const activeMarket = await getActiveMarketCountryCode();
  const [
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
    fcEscStacks,
  ] = await Promise.all([
    getFrames(),
    getMotors(),
    getPropellers(),
    getBatteries(),
    getEscs(),
    getFlightControllers(),
    getRadioReceivers(),
    getVideoTransmitters(),
    getGpsModules(),
    getBuzzers(),
    getFpvCameras(),
    getVideoAntennas(),
    getFcEscStacks({ market: activeMarket }),
  ]);
  const activeFcEscStacks = getActiveFcEscStacks(fcEscStacks);
  const componentCount =
    frames.length +
    motors.length +
    propellers.length +
    batteries.length +
    escs.length +
    flightControllers.length +
    radioReceivers.length +
    videoTransmitters.length +
    gpsModules.length +
    buzzers.length +
    fpvCameras.length +
    videoAntennas.length;
  const catalogEntryCount = componentCount + activeFcEscStacks.length;

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-10">
        <Link href="/" className="text-sm font-medium text-zinc-600">
          Retour à l’accueil
        </Link>

        <header className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            Catalogue FPV
          </p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Composants disponibles
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Consulte les frames, moteurs, hélices, batteries, ESC, contrôleurs
            de vol, récepteurs radio, émetteurs vidéo, modules GPS, buzzers,
            caméras FPV et antennes vidéo disponibles pour préparer une
            configuration de drone FPV compatible.
          </p>
          <p className="mt-4 text-sm font-semibold text-zinc-600">
            {formatCount(
              catalogEntryCount,
              "composant disponible",
              "composants disponibles",
            )}
          </p>
        </header>

        <CatalogSection
          title="Frames"
          description="Les châssis définissent la taille maximale des hélices, les formats de montage moteur et les contraintes physiques principales."
          countLabel={formatCount(
            frames.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune frame disponible"
          emptyDescription="La catégorie frame existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={frames.length === 0}
        >
          {frames.map((frame) => (
            <FrameCard key={frame.id} frame={frame} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Stacks FC + ESC"
          description="Les stacks regroupent un contrôleur de vol et un ESC compatibles, avec un prix et un poids comptés une seule fois."
          countLabel={formatCount(activeFcEscStacks.length, "stack", "stacks")}
          emptyTitle="Aucune stack FC + ESC disponible"
          emptyDescription="Aucune stack active n’est encore publiée dans le catalogue."
          isEmpty={activeFcEscStacks.length === 0}
        >
          {activeFcEscStacks.map((stack) => (
            <FcEscStackCatalogCard
              key={"id" in stack ? stack.id : stack.flightController.id}
              stack={stack}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Moteurs"
          description="Les moteurs indiquent leur motif de montage frame, leur type de montage d’hélice et leur plage de batterie."
          countLabel={formatCount(
            motors.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun moteur disponible"
          emptyDescription="La catégorie motor existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={motors.length === 0}
        >
          {motors.map((motor) => (
            <MotorCard key={motor.id} motor={motor} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Hélices"
          description="Les hélices décrivent leur diamètre, leur pas, leur nombre de pales et leur type de montage."
          countLabel={formatCount(
            propellers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune hélice disponible"
          emptyDescription="La catégorie propeller existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={propellers.length === 0}
        >
          {propellers.map((propeller) => (
            <PropellerCard key={propeller.id} propeller={propeller} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Batteries"
          description="Les batteries indiquent leur chimie, leur nombre de cellules, leur capacité, leurs taux de décharge et leur connecteur."
          countLabel={formatCount(
            batteries.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune batterie disponible"
          emptyDescription="La catégorie battery existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={batteries.length === 0}
        >
          {batteries.map((battery) => (
            <BatteryCard key={battery.id} battery={battery} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="ESC"
          description="Les ESC indiquent leur type, leur courant accepté, leur plage de batterie, leur motif de montage et leur connecteur d’alimentation."
          countLabel={formatCount(escs.length, "composant", "composants")}
          emptyTitle="Aucun ESC disponible"
          emptyDescription="La catégorie esc existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={escs.length === 0}
        >
          {escs.map((esc) => (
            <EscCard key={esc.id} esc={esc} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Contrôleurs de vol"
          description="Les contrôleurs de vol indiquent leur MCU, leur gyroscope, leurs sorties moteur, leur plage de batterie et leur format de montage."
          countLabel={formatCount(
            flightControllers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun contrôleur de vol disponible"
          emptyDescription="La catégorie flight-controller existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={flightControllers.length === 0}
        >
          {flightControllers.map((flightController) => (
            <FlightControllerCard
              key={flightController.id}
              flightController={flightController}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Récepteurs radio"
          description="Les récepteurs radio indiquent leur protocole, leur bande de fréquence, leur connexion au contrôleur de vol et leurs besoins en UART."
          countLabel={formatCount(
            radioReceivers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun récepteur radio disponible"
          emptyDescription="La catégorie radio-receiver existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={radioReceivers.length === 0}
        >
          {radioReceivers.map((radioReceiver) => (
            <RadioReceiverCard
              key={radioReceiver.id}
              radioReceiver={radioReceiver}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Émetteurs vidéo"
          description="Les émetteurs vidéo indiquent leur système vidéo, leur bande de fréquence, leur plage de batterie, leur puissance et leurs besoins en UART."
          countLabel={formatCount(
            videoTransmitters.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun émetteur vidéo disponible"
          emptyDescription="La catégorie video-transmitter existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={videoTransmitters.length === 0}
        >
          {videoTransmitters.map((videoTransmitter) => (
            <VideoTransmitterCard
              key={videoTransmitter.id}
              videoTransmitter={videoTransmitter}
            />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Modules GPS"
          description="Les modules GPS indiquent leur connexion au contrôleur de vol, leurs besoins en UART, leurs constellations et leurs caractéristiques de réception."
          countLabel={formatCount(
            gpsModules.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun module GPS disponible"
          emptyDescription="La catégorie gps-module existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={gpsModules.length === 0}
        >
          {gpsModules.map((gpsModule) => (
            <GpsModuleCard key={gpsModule.id} gpsModule={gpsModule} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Buzzers"
          description="Les buzzers indiquent leur plage de cellules batterie, leur interface de commande, leur batterie de secours et leurs alarmes."
          countLabel={formatCount(
            buzzers.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucun buzzer disponible"
          emptyDescription="La catégorie buzzer existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={buzzers.length === 0}
        >
          {buzzers.map((buzzer) => (
            <BuzzerCard key={buzzer.id} buzzer={buzzer} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Caméras FPV"
          description="Les caméras FPV indiquent leur système vidéo, leur capteur, leur résolution, leur format mécanique et leur plage de tension."
          countLabel={formatCount(
            fpvCameras.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune caméra FPV disponible"
          emptyDescription="La catégorie fpv-camera existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={fpvCameras.length === 0}
        >
          {fpvCameras.map((fpvCamera) => (
            <FpvCameraCard key={fpvCamera.id} fpvCamera={fpvCamera} />
          ))}
        </CatalogSection>

        <CatalogSection
          title="Antennes vidéo"
          description="Les antennes vidéo indiquent leur bande de fréquence, leur polarisation, leur connecteur, leur gain et leurs contraintes physiques."
          countLabel={formatCount(
            videoAntennas.length,
            "composant",
            "composants",
          )}
          emptyTitle="Aucune antenne vidéo disponible"
          emptyDescription="La catégorie video-antenna existe, mais aucun composant n’est encore publié dans le catalogue."
          isEmpty={videoAntennas.length === 0}
        >
          {videoAntennas.map((videoAntenna) => (
            <VideoAntennaCard
              key={videoAntenna.id}
              videoAntenna={videoAntenna}
            />
          ))}
        </CatalogSection>
      </section>
    </main>
  );
}
