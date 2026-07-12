"use client";

import { useState, type ReactNode } from "react";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import {
  checkFramePropellerCompatibility,
  FRAME_PROPELLER_COMPATIBILITY_CODES,
  type FramePropellerCompatibilityResult,
} from "@/features/compatibility/frame-propeller-compatibility";

type FramePropellerBuilderProps = {
  frames: CatalogFrame[];
  propellers: CatalogPropeller[];
};

function formatOptionLabel(component: { brand: string; model: string }) {
  return `${component.brand} — ${component.model}`;
}

function EmptyNotice({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-700">
      {children}
    </p>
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
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="font-medium text-zinc-500">Hélices max.</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.max_prop_size_inches} pouces
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Empattement</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.wheelbase_mm} mm
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Format</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.frame_format}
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
          <dt className="font-medium text-zinc-500">Pitch</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.pitch_inches} pouces
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Nombre de pales</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.blade_count}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Montage</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {specifications.mount_type}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function CompatibilityResult({
  result,
}: {
  result: FramePropellerCompatibilityResult;
}) {
  const isCompatible =
    result.code === FRAME_PROPELLER_COMPATIBILITY_CODES.fitsFrame;
  const title = isCompatible ? "Compatible" : "Incompatible";
  const statusClassName = isCompatible
    ? "border-emerald-200 bg-emerald-50"
    : "border-amber-200 bg-amber-50";

  return (
    <div className={`rounded-md border p-5 ${statusClassName}`}>
      <h2 className="text-xl font-bold tracking-normal text-zinc-950">
        {title}
      </h2>
      <p className="mt-3 text-sm leading-6 text-zinc-700">{result.message}</p>

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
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
        <div>
          <dt className="font-medium text-zinc-500">Code métier</dt>
          <dd className="mt-1 break-all font-mono text-xs font-semibold text-zinc-700">
            {result.code}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function FramePropellerBuilder({
  frames,
  propellers,
}: FramePropellerBuilderProps) {
  const [selectedFrameId, setSelectedFrameId] = useState("");
  const [selectedPropellerId, setSelectedPropellerId] = useState("");

  const selectedFrame = frames.find((frame) => frame.id === selectedFrameId);
  const selectedPropeller = propellers.find(
    (propeller) => propeller.id === selectedPropellerId,
  );
  const compatibilityResult =
    selectedFrame && selectedPropeller
      ? checkFramePropellerCompatibility(
          selectedFrame.specifications,
          selectedPropeller.specifications,
        )
      : null;

  const hasFrames = frames.length > 0;
  const hasPropellers = propellers.length > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
      <section className="rounded-md border border-zinc-200 bg-white p-5">
        <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
          Sélections
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-700">
          Choisis une frame et une hélice. La vérification utilise uniquement
          le diamètre de l’hélice et la limite déclarée par la frame.
        </p>

        <div className="mt-6 grid gap-5">
          <div>
            <label
              htmlFor="builder-frame-select"
              className="text-sm font-semibold text-zinc-700"
            >
              Frame
            </label>
            <select
              id="builder-frame-select"
              value={selectedFrameId}
              onChange={(event) => setSelectedFrameId(event.target.value)}
              disabled={!hasFrames}
              className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-950 shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500"
            >
              <option value="">
                {hasFrames ? "Choisir une frame" : "Aucune frame disponible"}
              </option>
              {frames.map((frame) => (
                <option key={frame.id} value={frame.id}>
                  {formatOptionLabel(frame)}
                </option>
              ))}
            </select>
            {!hasFrames ? (
              <EmptyNotice>
                La catégorie frame existe, mais aucun composant n’est
                disponible pour le configurateur.
              </EmptyNotice>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="builder-propeller-select"
              className="text-sm font-semibold text-zinc-700"
            >
              Hélice
            </label>
            <select
              id="builder-propeller-select"
              value={selectedPropellerId}
              onChange={(event) => setSelectedPropellerId(event.target.value)}
              disabled={!hasPropellers}
              className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-950 shadow-sm outline-none transition-colors focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500"
            >
              <option value="">
                {hasPropellers
                  ? "Choisir une hélice"
                  : "Aucune hélice disponible"}
              </option>
              {propellers.map((propeller) => (
                <option key={propeller.id} value={propeller.id}>
                  {formatOptionLabel(propeller)}
                </option>
              ))}
            </select>
            {!hasPropellers ? (
              <EmptyNotice>
                La catégorie propeller existe, mais aucune hélice n’est
                disponible pour le configurateur.
              </EmptyNotice>
            ) : null}
          </div>
        </div>
      </section>

      <section
        aria-live="polite"
        className="rounded-md border border-zinc-200 bg-white p-5"
      >
        {compatibilityResult ? (
          <CompatibilityResult result={compatibilityResult} />
        ) : (
          <div>
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Résultat
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-700">
              Sélectionne une frame et une hélice pour vérifier leur
              compatibilité.
            </p>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:col-span-2 lg:grid-cols-2">
        {selectedFrame ? (
          <FrameSummary frame={selectedFrame} />
        ) : (
          <section className="rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-bold tracking-normal text-zinc-950">
              Frame sélectionnée
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-700">
              Aucune frame sélectionnée.
            </p>
          </section>
        )}

        {selectedPropeller ? (
          <PropellerSummary propeller={selectedPropeller} />
        ) : (
          <section className="rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-lg font-bold tracking-normal text-zinc-950">
              Hélice sélectionnée
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-700">
              Aucune hélice sélectionnée.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
