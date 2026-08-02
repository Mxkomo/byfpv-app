"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FrameCommercialConfiguration } from "../../../server/aliexpress-frame-ingestion/frame-variant-ambiguity";
import type { SaveFrameCommercialConfigurationResolutionActionResult } from "../../../server/provider-product-review/provider-product-frame-commercial-configuration-resolution-action";

type Action = (
  formData: FormData,
) => Promise<SaveFrameCommercialConfigurationResolutionActionResult>;

const INITIAL_STATE: SaveFrameCommercialConfigurationResolutionActionResult =
  Object.freeze({ ok: false, code: "invalid-input", message: "" });

export function frameCommercialConfigurationLabel(
  configuration: FrameCommercialConfiguration,
) {
  return configuration === "dc" ? "DC" : "Wide X";
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-11 rounded-xl border border-[var(--byfpv-accent)] bg-[var(--byfpv-accent)] px-4 py-2 text-sm font-bold text-[var(--byfpv-bg)] outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Enregistrement…" : "Confirmer la configuration"}
    </button>
  );
}

export function FrameCommercialConfigurationResolutionForm({
  action,
  providerProductId,
  sourceSnapshotId,
  detectedConfigurations,
  currentResolution,
  resolutionFresh,
}: Readonly<{
  action: Action;
  providerProductId: string;
  sourceSnapshotId: string;
  detectedConfigurations: readonly FrameCommercialConfiguration[];
  currentResolution: Readonly<{
    selectedConfiguration: FrameCommercialConfiguration;
    revision: number;
    sourceSnapshotId: string;
  }> | null;
  resolutionFresh: boolean;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previous: SaveFrameCommercialConfigurationResolutionActionResult,
      formData: FormData,
    ) => action(formData),
    INITIAL_STATE,
  );

  return (
    <form
      action={formAction}
      className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5"
    >
      <input type="hidden" name="providerProductId" value={providerProductId} />
      <input
        type="hidden"
        name="expectedSourceSnapshotId"
        value={sourceSnapshotId}
      />
      <input
        type="hidden"
        name="expectedResolutionRevision"
        value={currentResolution?.revision ?? ""}
      />
      <h2 className="text-xl font-bold text-[var(--byfpv-text)]">
        Résoudre la configuration commerciale
      </h2>
      <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
        Sélectionnez la configuration fournisseur examinée. Cette décision ne
        détermine pas le format canonique du châssis : DC n’est pas traduit en
        deadcat et Wide X n’est pas traduit en squashed-x.
      </p>
      <p className="mt-2 text-xs text-[var(--byfpv-muted)]">
        Snapshot : {sourceSnapshotId} · Résolution : {currentResolution
          ? `révision ${currentResolution.revision} — ${resolutionFresh ? "fraîche" : "obsolète"}`
          : "requise"}
      </p>

      <fieldset className="mt-4 space-y-2">
        <legend className="text-sm font-semibold text-[var(--byfpv-text)]">
          Configurations détectées
        </legend>
        {detectedConfigurations.map((configuration) => (
          <label
            key={configuration}
            className="flex min-h-11 items-center gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-3 text-sm text-[var(--byfpv-text)]"
          >
            <input
              type="radio"
              name="selectedConfiguration"
              value={configuration}
              defaultChecked={
                currentResolution?.selectedConfiguration === configuration
              }
              required
              className="size-5 accent-[var(--byfpv-accent)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)]"
            />
            {frameCommercialConfigurationLabel(configuration)}
          </label>
        ))}
      </fieldset>

      <label className="mt-4 flex items-start gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm text-[var(--byfpv-text)]">
        <input
          type="checkbox"
          name="confirmFrameCommercialConfiguration"
          value="true"
          required
          className="mt-0.5 size-5 accent-[var(--byfpv-accent)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)]"
        />
        <span>
          Je confirme que les données techniques saisies concernent cette
          configuration commerciale précise.
        </span>
      </label>

      {!state.ok && state.message ? (
        <p role="alert" className="mt-3 text-sm text-[var(--byfpv-danger)]">
          {state.message}
        </p>
      ) : state.ok ? (
        <p className="mt-3 text-sm text-[var(--byfpv-success)]">
          {state.changed
            ? "Configuration commerciale enregistrée."
            : "Cette configuration est déjà enregistrée."}
        </p>
      ) : null}

      <div className="mt-4">
        <SubmitButton />
      </div>
    </form>
  );
}
