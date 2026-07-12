"use client";

import { useState, type ReactNode } from "react";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import {
  checkFrameMotorCompatibility,
  type FrameMotorCompatibilityResult,
} from "@/features/compatibility/frame-motor-compatibility";
import {
  checkFramePropellerCompatibility,
  type FramePropellerCompatibilityResult,
} from "@/features/compatibility/frame-propeller-compatibility";
import {
  checkMotorPropellerCompatibility,
  type MotorPropellerCompatibilityResult,
} from "@/features/compatibility/motor-propeller-compatibility";

type FrameMotorPropellerBuilderProps = {
  frames: CatalogFrame[];
  motors: CatalogMotor[];
  propellers: CatalogPropeller[];
};

type CompatibilityResult =
  | FramePropellerCompatibilityResult
  | FrameMotorCompatibilityResult
  | MotorPropellerCompatibilityResult;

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
            {specifications.pitch_inches} pouces
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-medium text-zinc-500">Montage hélice</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.mount_type}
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
  selectedFrame,
  selectedMotor,
  selectedPropeller,
}: {
  selectedFrame: CatalogFrame | undefined;
  selectedMotor: CatalogMotor | undefined;
  selectedPropeller: CatalogPropeller | undefined;
}) {
  const missing = [
    selectedFrame ? null : "une frame",
    selectedMotor ? null : "un moteur",
    selectedPropeller ? null : "une hélice",
  ].filter(Boolean);

  if (missing.length === 0) {
    return null;
  }

  return (
    <p className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">
      Sélectionne encore {missing.join(", ")} pour compléter toutes les
      vérifications.
    </p>
  );
}

export function FrameMotorPropellerBuilder({
  frames,
  motors,
  propellers,
}: FrameMotorPropellerBuilderProps) {
  const [selectedFrameId, setSelectedFrameId] = useState("");
  const [selectedMotorId, setSelectedMotorId] = useState("");
  const [selectedPropellerId, setSelectedPropellerId] = useState("");

  const selectedFrame = frames.find((frame) => frame.id === selectedFrameId);
  const selectedMotor = motors.find((motor) => motor.id === selectedMotorId);
  const selectedPropeller = propellers.find(
    (propeller) => propeller.id === selectedPropellerId,
  );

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

  const hasFrames = frames.length > 0;
  const hasMotors = motors.length > 0;
  const hasPropellers = propellers.length > 0;
  const hasAllSelections = Boolean(
    selectedFrame && selectedMotor && selectedPropeller,
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
      <section className="rounded-md border border-zinc-200 bg-white p-5">
        <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
          Sélections
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Choisis une frame, un moteur et une hélice. Le résultat global compose
          uniquement les trois règles de compatibilité existantes.
        </p>

        <div className="mt-6 grid gap-5">
          <SelectField
            id="builder-frame-select"
            label="Frame"
            value={selectedFrameId}
            onChange={setSelectedFrameId}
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
            id="builder-motor-select"
            label="Moteur"
            value={selectedMotorId}
            onChange={setSelectedMotorId}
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

          <SelectField
            id="builder-propeller-select"
            label="Hélice"
            value={selectedPropellerId}
            onChange={setSelectedPropellerId}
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

        {hasAllSelections ? <GlobalResult results={relationResults} /> : null}

        {relationResults.map((relationResult) => (
          <CompatibilityCard
            key={relationResult.name}
            name={relationResult.name}
            result={relationResult.result}
          />
        ))}

        <MissingSelections
          selectedFrame={selectedFrame}
          selectedMotor={selectedMotor}
          selectedPropeller={selectedPropeller}
        />
      </section>

      <div className="grid gap-6 lg:col-span-2 xl:grid-cols-3">
        {selectedFrame ? (
          <FrameSummary frame={selectedFrame} />
        ) : (
          <EmptySummary title="Frame sélectionnée" />
        )}

        {selectedMotor ? (
          <MotorSummary motor={selectedMotor} />
        ) : (
          <EmptySummary title="Moteur sélectionné" />
        )}

        {selectedPropeller ? (
          <PropellerSummary propeller={selectedPropeller} />
        ) : (
          <EmptySummary title="Hélice sélectionnée" />
        )}
      </div>
    </div>
  );
}
