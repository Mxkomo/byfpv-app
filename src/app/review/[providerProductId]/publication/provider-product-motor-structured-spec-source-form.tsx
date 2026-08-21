"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { MotorSpecifications } from "../../../../features/catalog/motor-specifications";
import type { SaveProviderProductMotorStructuredSpecSourceActionResult } from "../../../../server/provider-product-review/provider-product-motor-structured-spec-source-action";

type SaveAction = (
  formData: FormData,
) => Promise<SaveProviderProductMotorStructuredSpecSourceActionResult>;

const INITIAL_STATE: SaveProviderProductMotorStructuredSpecSourceActionResult =
  Object.freeze({
    ok: false,
    code: "invalid-input",
    message: "",
    issues: Object.freeze([]),
  });

type MotorStructuredSpecField = Readonly<{
  name:
    | "stator_width_mm"
    | "stator_height_mm"
    | "kv"
    | "mount_pattern_mm"
    | "propeller_mount_type"
    | "shaft_diameter_mm"
    | "motor_weight_grams"
    | "min_battery_cells"
    | "max_battery_cells";
  label: string;
  type: "text" | "number";
  inputMode?: "decimal" | "numeric";
  placeholder?: string;
}>;

// Champs numériques en type="text" + inputMode plutôt que type="number" :
// un <input type="number"> rejette silencieusement la virgule décimale
// (ex. "22,5" tapé devient "22" dans le DOM, sans erreur ni avertissement),
// ce qui fait passer un champ pourtant rempli pour manquant. Le parsing
// serveur (formNumber) gère déjà la virgule comme le point ; il suffit que
// le champ la laisse passer.
const FIELDS: readonly MotorStructuredSpecField[] = [
  {
    name: "stator_width_mm",
    label: "Largeur du stator (mm)",
    type: "text",
    inputMode: "decimal",
  },
  {
    name: "stator_height_mm",
    label: "Hauteur du stator (mm)",
    type: "text",
    inputMode: "decimal",
  },
  {
    name: "kv",
    label: "KV",
    type: "text",
    inputMode: "numeric",
  },
  {
    name: "mount_pattern_mm",
    label: "Entraxe de montage moteur",
    type: "text",
  },
  {
    name: "propeller_mount_type",
    label: "Type de montage hélice",
    type: "text",
    placeholder: "Laisser vide si non communiqué",
  },
  {
    name: "shaft_diameter_mm",
    label: "Diamètre de l’axe (mm)",
    type: "text",
    inputMode: "decimal",
  },
  {
    name: "motor_weight_grams",
    label: "Poids du moteur (g)",
    type: "text",
    inputMode: "decimal",
  },
  {
    name: "min_battery_cells",
    label: "Cellules batterie minimales (S)",
    type: "text",
    inputMode: "numeric",
  },
  {
    name: "max_battery_cells",
    label: "Cellules batterie maximales (S)",
    type: "text",
    inputMode: "numeric",
  },
];

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-11 rounded-xl border border-[var(--byfpv-accent)] bg-[var(--byfpv-accent)] px-4 py-2 text-sm font-bold text-[var(--byfpv-bg)] outline-none hover:brightness-110 focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:border-[var(--byfpv-border)] disabled:bg-[var(--byfpv-surface-raised)] disabled:text-[var(--byfpv-muted)]"
    >
      {pending
        ? "Sauvegarde en cours"
        : "Enregistrer les données techniques"}
    </button>
  );
}

export function ProviderProductMotorStructuredSpecSourceForm({
  action,
  providerProductId,
  initialDraft,
}: Readonly<{
  action: SaveAction;
  providerProductId: string;
  initialDraft: Partial<MotorSpecifications> | null;
}>) {
  const [state, formAction] = useActionState(
    async (
      _previousState: SaveProviderProductMotorStructuredSpecSourceActionResult,
      formData: FormData,
    ) => action(formData),
    INITIAL_STATE,
  );

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5"
    >
      <input type="hidden" name="providerProductId" value={providerProductId} />
      <div className="max-w-3xl">
        <p className="text-sm font-semibold uppercase text-[var(--byfpv-muted)]">
          Source privée versionnée
        </p>
        <h2 className="mt-2 text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          Données techniques de référence — moteur
        </h2>
        <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
          Ces valeurs constituent la source technique unique utilisée par le
          catalogue et le configurateur. La publication les reprend sans
          seconde copie éditable.
        </p>
      </div>

      {state.ok ? (
        <div className="mt-4 rounded-xl border border-[var(--byfpv-success)] bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold text-[var(--byfpv-success)]" role="status">
          {state.changed
            ? "Source du moteur sauvegardée."
            : "Aucune modification détectée."}
        </div>
      ) : state.message ? (
        <div className="mt-4 rounded-xl border border-[var(--byfpv-danger)] bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold text-[var(--byfpv-danger)]" role="alert">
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
        {FIELDS.map((field) => (
          <div key={field.name}>
            <label
              htmlFor={`motor-structured-source-${field.name}`}
              className="text-sm font-semibold text-[var(--byfpv-text)]"
            >
              {field.label}
            </label>
            <input
              id={`motor-structured-source-${field.name}`}
              name={field.name}
              type={field.type}
              inputMode={field.inputMode}
              placeholder={field.placeholder}
              defaultValue={initialDraft?.[field.name] ?? ""}
              className="mt-2 min-h-11 w-full rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-3 py-2 text-sm text-[var(--byfpv-text)] outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            />
          </div>
        ))}
      </div>

      <div className="mt-5">
        <SubmitButton />
      </div>
    </form>
  );
}
