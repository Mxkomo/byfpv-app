"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { FrameSpecifications } from "../../../../features/catalog/frame-specifications";
import type { FrameSpecs } from "../../../../server/product-spec-extraction/product-spec-types";
import type { FrameCommercialConfiguration } from "../../../../server/aliexpress-frame-ingestion/frame-variant-ambiguity";
import type { SaveProviderProductFrameStructuredSpecSourceActionResult } from "../../../../server/provider-product-review/provider-product-frame-structured-spec-source-action";

type SaveAction = (
  formData: FormData,
) => Promise<SaveProviderProductFrameStructuredSpecSourceActionResult>;

const INITIAL_STATE: SaveProviderProductFrameStructuredSpecSourceActionResult =
  Object.freeze({
    ok: false,
    code: "invalid-input",
    message: "",
    issues: Object.freeze([]),
  });

type FrameStructuredSpecField = Readonly<{
  name:
    | "wheelbase_mm"
    | "max_prop_size_inches"
    | "motor_mount_patterns_mm"
    | "stack_mount_patterns_mm"
    | "camera_widths_mm"
    | "frame_weight_grams"
    | "frame_format";
  label: string;
  type: "text" | "number";
  min?: string;
  step?: string;
  placeholder?: string;
  help?: string;
  required?: boolean;
}>;

const FIELDS: readonly FrameStructuredSpecField[] = [
  {
    name: "wheelbase_mm",
    label: "Empattement (mm)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "max_prop_size_inches",
    label: "Taille maximale d’hélice (pouces)",
    type: "number",
    min: "0.01",
    step: "any",
  },
  {
    name: "motor_mount_patterns_mm",
    label: "Patterns de montage moteur (mm)",
    type: "text",
    placeholder: "16x16, 19x19",
    help: "Sépare les valeurs par une virgule, un point-virgule ou un retour à la ligne.",
  },
  {
    name: "stack_mount_patterns_mm",
    label: "Patterns de montage stack (mm)",
    type: "text",
    placeholder: "20x20, 30.5x30.5",
    help: "Sépare les valeurs par une virgule, un point-virgule ou un retour à la ligne.",
  },
  {
    name: "camera_widths_mm",
    label: "Largeurs de caméra compatibles (mm)",
    type: "text",
    placeholder: "Laisser vide si non communiqué",
    help: "Sépare les valeurs numériques par une virgule, un point-virgule ou un retour à la ligne.",
    required: false,
  },
  {
    name: "frame_weight_grams",
    label: "Poids de la frame (g)",
    type: "number",
    min: "0.01",
    step: "any",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
  {
    name: "frame_format",
    label: "Format de frame",
    type: "text",
    placeholder: "Laisser vide si non communiqué",
    required: false,
  },
];

function fieldDefaultValue(
  field: FrameStructuredSpecField,
  initialDraft: Partial<FrameSpecifications> | null,
) {
  if (!initialDraft) {
    return "";
  }

  switch (field.name) {
    case "motor_mount_patterns_mm":
      return initialDraft.motor_mount_patterns_mm?.join(", ") ?? "";
    case "stack_mount_patterns_mm":
      return initialDraft.stack_mount_patterns_mm?.join(", ") ?? "";
    case "camera_widths_mm":
      return initialDraft.camera_widths_mm?.join(", ") ?? "";
    default:
      return initialDraft[field.name] ?? "";
  }
}

function fieldEvidence(field: FrameStructuredSpecField, specs: FrameSpecs | null) {
  if (!specs) return null;

  switch (field.name) {
    case "wheelbase_mm":
      return specs.wheelbaseMm ?? null;
    case "max_prop_size_inches":
      return specs.supportedPropSizeIn ?? null;
    case "motor_mount_patterns_mm":
      return specs.motorMountPatternsMm ?? null;
    case "stack_mount_patterns_mm":
      return specs.stackMountPatternsMm ?? null;
    case "camera_widths_mm":
      return specs.cameraWidthsMm ?? null;
    case "frame_weight_grams":
      return specs.frameWeightGrams ?? null;
    case "frame_format":
      return specs.frameFormat ?? null;
  }
}

function SubmitButton({ blocked }: Readonly<{ blocked: boolean }>) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending || blocked}
      className="min-h-11 rounded-xl border border-[var(--byfpv-accent)] bg-[var(--byfpv-accent)] px-4 py-2 text-sm font-bold text-[var(--byfpv-bg)] outline-none hover:brightness-110 focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:border-[var(--byfpv-border)] disabled:bg-[var(--byfpv-surface-raised)] disabled:text-[var(--byfpv-muted)]"
    >
      {pending ? "Sauvegarde en cours" : "Enregistrer les données techniques"}
    </button>
  );
}

export function ProviderProductFrameStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
  automaticExtraction,
  sourceSnapshotId,
  automaticExtractionId,
  structuredSourceRevision,
  variantAmbiguities,
  detectedCommercialConfigurations = [],
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  initialDraft: Partial<FrameSpecifications> | null;
  automaticExtraction: FrameSpecs | null;
  sourceSnapshotId: string;
  automaticExtractionId: string;
  structuredSourceRevision: number | null;
  variantAmbiguities: readonly string[];
  detectedCommercialConfigurations?: readonly FrameCommercialConfiguration[];
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: SaveProviderProductFrameStructuredSpecSourceActionResult,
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
      <input type="hidden" name="sourceSnapshotId" value={sourceSnapshotId} />
      <input
        type="hidden"
        name="automaticExtractionId"
        value={automaticExtractionId}
      />
      <input
        type="hidden"
        name="structuredSourceRevision"
        value={structuredSourceRevision ?? ""}
      />
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase text-[var(--byfpv-muted)]">
          Source privée versionnée
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          Données techniques de référence — frame
        </h2>
        <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
          Ces valeurs constituent la source technique unique utilisée par le
          catalogue et le configurateur. La publication les reprend sans
          seconde copie éditable.
        </p>
      </div>

      {variantAmbiguities.length > 0 ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-4 text-sm text-[var(--byfpv-text)]"
        >
          {detectedCommercialConfigurations.length > 1
            ? `Annonce fournisseur ambiguë : plusieurs configurations commerciales de châssis sont présentes (${detectedCommercialConfigurations
                .map((configuration) =>
                  configuration === "dc" ? "DC" : "Wide X",
                )
                .join(", ")}). Aucune correspondance avec un format canonique n’est déduite automatiquement.`
            : "Variante technique ambiguë : la source structurée ne peut pas être confirmée tant que les variantes ne sont pas résolues."}
        </div>
      ) : null}

      {state.ok ? (
        <div className="mt-4 rounded-xl border border-[var(--byfpv-success)] bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold text-[var(--byfpv-success)]">
          {state.changed
            ? "Source de la frame sauvegardée."
            : "Aucune modification détectée."}
        </div>
      ) : state.message ? (
        <div className="mt-4 rounded-xl border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold text-[var(--byfpv-danger)]">
          {state.message}
        </div>
      ) : null}

      {!state.ok && state.issues.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--byfpv-danger)]">
          {state.issues.map((issue) => (
            <li key={`${issue.field}-${issue.code}`}>
              {issue.field} : {issue.message}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {FIELDS.map((field) => {
          const evidence = fieldEvidence(field, automaticExtraction);

          return <div key={field.name}>
            <label
              htmlFor={`frame-structured-source-${field.name}`}
              className="text-sm font-semibold text-[var(--byfpv-text)]"
            >
              {field.label}
            </label>
            <input
              id={`frame-structured-source-${field.name}`}
              name={field.name}
              type={field.type}
              min={field.min}
              step={field.step}
              placeholder={field.placeholder}
              defaultValue={fieldDefaultValue(field, initialDraft)}
              required={field.required ?? true}
              className="mt-2 min-h-11 w-full rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-3 py-2 text-sm text-[var(--byfpv-text)] outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            />
            {field.help ? (
              <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
                {field.help}
              </p>
            ) : null}
            {evidence ? (
              <p className="mt-2 text-xs leading-5 text-[var(--byfpv-success)]">
                Preuve automatique ({evidence.confidence}) : {evidence.evidence}
              </p>
            ) : (
              <p className="mt-2 text-xs leading-5 text-[var(--byfpv-muted)]">
                Aucune preuve automatique — valeur à vérifier et confirmer humainement.
              </p>
            )}
          </div>
        })}
      </div>

      <label className="mt-5 flex min-h-11 items-start gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm text-[var(--byfpv-text)]">
        <input
          type="checkbox"
          name="confirmSpecifications"
          value="true"
          required
          className="mt-0.5 size-5 accent-[var(--byfpv-accent)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--byfpv-accent)]"
        />
        <span>
          Je confirme que ces spécifications (y compris les champs laissés
          vides comme non communiqués) correspondent au châssis et à la
          variante technique examinés.
        </span>
      </label>

      <div className="mt-5" aria-disabled={variantAmbiguities.length > 0}>
        <SubmitButton blocked={variantAmbiguities.length > 0} />
      </div>
    </form>
  );
}
