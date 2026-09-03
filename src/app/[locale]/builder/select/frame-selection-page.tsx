"use client";

import { Link } from "../../../../i18n/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useState } from "react";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import { updateSelectionAfterFrameChange } from "../builder-battery-selection";
import {
  filterFramesBySearch,
  FRAME_SEARCH_PLACEHOLDER,
  NO_FRAME_SEARCH_RESULTS_MESSAGE,
} from "../builder-frame-selection";
import { useBuilderSelection } from "../builder-selection-provider";

function formatList(values: string[] | number[], unit?: string) {
  return values.map((value) => `${value}${unit ? ` ${unit}` : ""}`).join(", ");
}

function formatNullableUnit(value: number | null, unit: string) {
  return value === null ? "Non communiqué" : `${value} ${unit}`;
}

function formatNullableText(value: string | null) {
  return value ?? "Non communiqué";
}

function formatNullableList(values: number[] | null, unit?: string) {
  return values === null ? "Non communiqué" : formatList(values, unit);
}

function FrameCard({
  frame,
  isSelected,
  onSelect,
}: {
  frame: CatalogFrame;
  isSelected: boolean;
  onSelect: (frameId: string) => void;
}) {
  const specifications = frame.specifications;

  return (
    <article className="min-w-0 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-sm">
      <div
        className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
        role={frame.imageUrl ? "img" : undefined}
        aria-label={
          frame.imageUrl
            ? `Image de la frame ${frame.brand} ${frame.model}`
            : undefined
        }
        style={frame.imageUrl ? { backgroundImage: `url(${frame.imageUrl})` } : {}}
      >
        {frame.imageUrl ? (
          <span className="sr-only">
            Image de la frame {frame.brand} {frame.model}
          </span>
        ) : (
          "Image à venir"
        )}
      </div>

      <div className="flex flex-col gap-4 p-5">
        <header className="min-w-0">
          <p className="break-words text-sm font-semibold text-zinc-500">
            {frame.brand}
          </p>
          <h2 className="mt-1 break-words text-xl font-bold tracking-normal text-zinc-950">
            {frame.model}
          </h2>
          {frame.description ? (
            <p className="mt-3 break-words text-sm leading-6 text-zinc-700">
              {frame.description}
            </p>
          ) : null}
        </header>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-medium text-zinc-500">Taille de frame</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.wheelbase_mm} mm
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">
              Diamètre d’hélice minimal
            </dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              Non modélisé
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">
              Diamètre d’hélice maximal
            </dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {specifications.max_prop_size_inches} pouces
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Montage moteur</dt>
            <dd className="mt-1 break-words font-semibold text-zinc-950">
              {formatList(specifications.motor_mount_patterns_mm, "mm")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-500">Poids</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullableUnit(specifications.frame_weight_grams, "g")}
            </dd>
          </div>
        </dl>

        <details className="rounded-md border border-zinc-200 p-3 text-sm">
          <summary className="cursor-pointer font-semibold text-zinc-800">
            Voir les détails
          </summary>
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-zinc-500">Format</dt>
              <dd className="mt-1 break-words font-semibold text-zinc-950">
                {formatNullableText(specifications.frame_format)}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-zinc-500">Montage stack</dt>
              <dd className="mt-1 break-words font-semibold text-zinc-950">
                {formatList(specifications.stack_mount_patterns_mm, "mm")}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-zinc-500">Largeurs caméra</dt>
              <dd className="mt-1 break-words font-semibold text-zinc-950">
                {formatNullableList(specifications.camera_widths_mm, "mm")}
              </dd>
            </div>
          </dl>
        </details>

        <button
          type="button"
          aria-pressed={isSelected}
          onClick={() => onSelect(frame.id)}
          className={`min-h-11 rounded-md border px-4 py-2 text-sm font-semibold outline-none transition-colors focus:ring-2 focus:ring-zinc-300 ${
            isSelected
              ? "border-zinc-950 bg-zinc-950 text-white"
              : "border-zinc-950 text-zinc-950 hover:bg-zinc-950 hover:text-white"
          }`}
        >
          {isSelected ? "Sélectionnée" : "Choisir"}
        </button>
      </div>
    </article>
  );
}

export function FrameSelectionPage({ frames }: { frames: CatalogFrame[] }) {
  const router = useRouter();
  const { selection, setSelection } = useBuilderSelection();
  const [searchQuery, setSearchQuery] = useState("");
  const visibleFrames = filterFramesBySearch(frames, searchQuery);

  const handleSelectFrame = (frameId: string) => {
    const nextSelection = updateSelectionAfterFrameChange(selection, frameId);

    setSelection(nextSelection);
    router.push("/builder");
  };

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la configuration
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Choisir une frame
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Sélectionne une frame du catalogue. La sélection appliquera la
            cascade existante et réinitialisera les composants dépendants.
          </p>
          <p className="mt-3 text-sm font-semibold text-zinc-600">
            {visibleFrames.length} frame
            {visibleFrames.length > 1 ? "s" : ""} visible
            {visibleFrames.length > 1 ? "s" : ""}
          </p>
        </header>

        <div>
          <label
            htmlFor="builder-frame-search"
            className="text-sm font-semibold text-zinc-700"
          >
            Recherche
          </label>
          <input
            id="builder-frame-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={FRAME_SEARCH_PLACEHOLDER}
            className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
          />
        </div>

        {visibleFrames.length === 0 ? (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold text-zinc-700">
            {NO_FRAME_SEARCH_RESULTS_MESSAGE}
          </p>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleFrames.map((frame) => (
              <FrameCard
                key={frame.id}
                frame={frame}
                isSelected={selection.frameId === frame.id}
                onSelect={handleSelectFrame}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
